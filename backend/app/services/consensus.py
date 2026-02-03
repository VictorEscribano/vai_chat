import asyncio
from app.services.ollama import generate_full, generate_stream
from app.models.schemas import ConsensusVote, ConsensusResult, KillEvent
from typing import AsyncGenerator
import json


FAST_CTX = 1024
DEEP_CTX = 4096
FAST_TIMEOUT = 60.0
DEEP_TIMEOUT = 180.0
CONVERGENCE_THRESHOLD = 0.75
DEFAULT_KILL_THRESHOLD = 0.3
MAX_DEBATE_ROUNDS = 5


def _get_params(mode: str):
    if mode == "deep":
        return DEEP_CTX, DEEP_TIMEOUT
    return FAST_CTX, FAST_TIMEOUT


def _build_conversation_prompt(prompt: str, history: list[dict]) -> str:
    if not history:
        return prompt
    context = "Previous conversation:\n"
    for msg in history:
        role_label = "User" if msg.get("role") == "user" else "AI Consensus"
        context += f"\n{role_label}: {msg.get('content', '')}\n"
    context += f"\nUser (new question): {prompt}\n"
    context += "\nRespond to the latest question, taking the conversation context into account."
    return context


def _build_council_intro(model_name: str, all_models: list[str]) -> str:
    others = [m for m in all_models if m != model_name]
    return f"""You are {model_name}, a member of the AI Council — a group of AI models deliberating together to produce the best possible answer.
Your fellow council members are: {', '.join(others)}.
Each member contributes their perspective. Models that fail to provide useful contributions may be eliminated and replaced.
Your goal: provide the most accurate, complete, and useful response you can. The council will synthesize all responses into a final consensus."""


def _build_first_round_prompt(
    original_prompt: str,
    model_name: str,
    all_models: list[str],
    conversation_history: list[dict] | None = None,
) -> str:
    base = (
        _build_conversation_prompt(original_prompt, conversation_history)
        if conversation_history
        else original_prompt
    )

    intro = _build_council_intro(model_name, all_models)

    return f"""{intro}

USER REQUEST:
{base}

Provide your best response to the user's request. Be thorough and precise."""


def _build_debate_prompt(
    original_prompt: str,
    model_name: str,
    previous_rounds: list[dict],
    killed_models: list[dict],
    conversation_history: list[dict] | None = None,
    all_models: list[str] | None = None,
) -> str:
    base = (
        _build_conversation_prompt(original_prompt, conversation_history)
        if conversation_history
        else original_prompt
    )

    # Determine current active models from latest round
    active = list((all_models or []))
    intro = _build_council_intro(model_name, active) if active else f"You are {model_name}, participating in a multi-round AI Council debate."

    # Check if this model is a replacement for a killed model
    replacement_note = ""
    for km in killed_models:
        if km.get("replacement") == model_name:
            replacement_note = f"\nIMPORTANT: You are replacing {km['model']}, who was eliminated from the council for: {km['reason']}. Learn from their failure — your predecessor was removed because they did not contribute useful content. You must do better."
            break

    prompt = f"""{intro}
{replacement_note}

ORIGINAL USER REQUEST:
{base}

=== PREVIOUS DEBATE ROUNDS ===
"""
    for rnd in previous_rounds:
        prompt += f"\n--- Round {rnd['round']} ---\n"
        for m, resp in rnd["responses"].items():
            prompt += f"\n[{m}]:\n{resp}\n"

    if killed_models:
        prompt += "\n=== ELIMINATED COUNCIL MEMBERS ===\n"
        for km in killed_models:
            repl = km.get('replacement')
            prompt += f"- {km['model']} was eliminated in round {km.get('round', '?')}. Reason: {km['reason']}."
            if repl:
                prompt += f" Replaced by: {repl}."
            prompt += "\n"

    prompt += f"""
Now it is your turn, {model_name}. You have read all previous responses from your fellow council members.
- Build on the strongest ideas from other members.
- If you agree with the emerging consensus, refine and strengthen the answer.
- If you disagree with specific points, explain clearly why and provide evidence.
- Avoid repeating what was already well-said — add value.
- Be concise but thorough.

Your response:"""
    return prompt


def _build_convergence_check_prompt(responses: dict[str, str]) -> str:
    block = ""
    for m, r in responses.items():
        block += f"\n--- {m} ---\n{r}\n"

    return f"""Evaluate convergence between these AI model responses.

MODEL RESPONSES:
{block}

Rate convergence on a scale from 0.0 to 1.0:
- 1.0 = All models essentially agree
- 0.5 = Some agreement, some disagreement
- 0.0 = Completely different answers

Respond ONLY with valid JSON:
{{"convergence_score": 0.X, "summary": "brief explanation"}}
"""


def _build_outlier_check_prompt(original_prompt: str, responses: dict[str, str], strictness: float) -> str:
    block = ""
    for m, r in responses.items():
        block += f"\n--- {m} ---\n{r}\n"

    threshold_desc = (
        "Be extremely strict. Any response that is not clearly correct, highly relevant, and well-structured should receive a very low weight. Mediocre is not enough."
        if strictness >= 0.8
        else "Be strict. Responses that are vague, off-topic, or add little value should receive low weights."
        if strictness >= 0.5
        else "Be lenient. Only flag responses that are clearly wrong, nonsensical, or completely off-topic."
    )

    return f"""You are a strict judge. The user asked a specific question/request. Your job is to evaluate whether each model ACTUALLY DID what was asked.

{threshold_desc}

ORIGINAL USER REQUEST:
{original_prompt}

MODEL RESPONSES:
{block}

CRITICAL EVALUATION CRITERIA (in order of importance):
1. DID THE MODEL DO WHAT WAS ASKED? If the user asked for code, did the model provide actual working code? If the user asked for a list, did it give a list? A model that ignores the request format deserves weight 0.0-0.2 regardless of other qualities.
2. CORRECTNESS: Is the content accurate and functional?
3. COMPLETENESS: Does it fully address all parts of the request?
4. QUALITY: Is it well-structured and clear?

For each model, assign a weight from 0.0 to 1.0:
- 1.0 = Excellent: fully answers the request in the correct format, correct and complete
- 0.7 = Good: answers the request but with minor issues
- 0.4 = Mediocre: partially answers but misses key aspects or format
- 0.1 = Bad: does not do what was asked, or is mostly wrong/irrelevant
- 0.0 = Useless: completely off-topic, empty, or nonsensical

Respond ONLY with valid JSON:
{{
  "evaluations": [
    {{"model": "name", "weight": 0.X, "reason": "brief reason"}}
  ]
}}
"""


def _build_arbiter_prompt(prompt: str, responses: dict[str, str], mode: str, strictness: float) -> str:
    mode_desc = (
        "Be thorough, detailed, and strict in your analysis. Provide comprehensive responses."
        if mode == "deep"
        else "Be concise but complete. Do not omit important content."
    )
    model_block = ""
    for model, resp in responses.items():
        model_block += f"\n--- {model} ---\n{resp}\n"

    strictness_desc = (
        "Be ruthless. If a response is mediocre, give it a very low weight. Only the best survive."
        if strictness >= 0.8
        else "Be demanding. Penalize weak or vague responses clearly."
        if strictness >= 0.5
        else "Be fair. Give reasonable weights unless a response is clearly poor."
    )

    return f"""You are the master arbiter AI. Multiple AI models answered the same question.

YOUR JOB:
1. First, check which models ACTUALLY DID what the user asked. If the user asked for code, did the model provide real, working code? If the user asked for a list, is there an actual list? Models that ignore the request deserve weight near 0.0.
2. Then, produce a COMPLETE, GENUINE final response that fully answers the user's original question.

{mode_desc}
{strictness_desc}

ORIGINAL USER REQUEST:
{prompt}

MODEL RESPONSES:
{model_block}

Respond ONLY with valid JSON in this exact format (no markdown, no explanation outside JSON):
{{
  "common_ideas": ["idea 1", "idea 2"],
  "contradictions": ["contradiction 1"],
  "best_model": "the model name whose response is best",
  "votes": [
    {{"model": "model_name", "weight": 0.8, "agrees_with": ["idea 1"], "disagrees_with": []}}
  ],
  "final_response": "YOUR COMPLETE RESPONSE HERE - see rules below"
}}

CRITICAL RULES FOR final_response:
- This is the response the user will see. It MUST be a complete, standalone answer to the original request.
- If the user asked for CODE, you MUST include full, working code in the final_response. Never omit code.
- If the best model gave great code, use that code as the base and improve it with good ideas from other models.
- If multiple models gave good but different code, combine the best parts into a single coherent solution.
- DO NOT just summarize what the models said. DO NOT say "Model X provided code that...". Instead, write the actual answer directly.
- The final_response should read as if a single expert wrote it from scratch, drawing on the best knowledge from all models.
- Include ALL relevant content: code blocks, explanations, examples — whatever the user needs.
- The response must be COMPLETE. Never truncate, abbreviate, or say "see above".

RULES FOR votes:
- Weight range: 0.0 to 1.0
- Models that actually did what was asked get higher weights
- Models that ignored the request format (e.g., no code when code was asked) get weight 0.0-0.2
- The best model gets weight close to 1.0
"""


def _parse_arbiter_response(raw: str) -> dict:
    text = raw.strip()
    if "```json" in text:
        text = text.split("```json")[1].split("```")[0].strip()
    elif "```" in text:
        text = text.split("```")[1].split("```")[0].strip()

    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1:
        try:
            return json.loads(text[start : end + 1])
        except json.JSONDecodeError:
            pass

    return {
        "common_ideas": ["Models provided diverse perspectives"],
        "contradictions": [],
        "votes": [],
        "final_response": raw,
    }


async def check_convergence(arbiter_model: str, responses: dict[str, str]) -> float:
    prompt = _build_convergence_check_prompt(responses)
    raw = await generate_full(arbiter_model, prompt, FAST_CTX, 60.0)
    try:
        parsed = _parse_arbiter_response(raw)
        return float(parsed.get("convergence_score", 0.5))
    except Exception:
        return 0.5


async def evaluate_outliers(
    arbiter_model: str, responses: dict[str, str], strictness: float = 0.5,
    original_prompt: str = "",
) -> list[dict]:
    # Dynamic kill threshold: higher strictness = higher threshold = more models killed
    # strictness 0.0 -> threshold 0.15 (very lenient)
    # strictness 0.5 -> threshold 0.30
    # strictness 1.0 -> threshold 0.50 (very strict)
    kill_threshold = 0.15 + strictness * 0.35

    prompt = _build_outlier_check_prompt(original_prompt, responses, strictness)
    raw = await generate_full(arbiter_model, prompt, FAST_CTX, 60.0)
    parsed = _parse_arbiter_response(raw)
    outliers = []
    for ev in parsed.get("evaluations", []):
        try:
            weight = float(ev.get("weight", 1.0))
        except (TypeError, ValueError):
            weight = 1.0
        if weight < kill_threshold:
            outliers.append({
                "model": ev["model"],
                "weight": weight,
                "reason": ev.get("reason", "Low alignment with consensus"),
            })
    return outliers


async def run_final_consensus(
    prompt: str,
    responses: dict[str, str],
    models: list[str],
    mode: str = "fast",
    arbiter_model: str | None = None,
    strictness: float = 0.5,
) -> ConsensusResult:
    valid_responses = {
        m: r
        for m, r in responses.items()
        if not r.startswith("[ERROR]") and not r.startswith("[TIMEOUT]")
    }

    if not valid_responses:
        return ConsensusResult(
            prompt=prompt,
            votes=[
                ConsensusVote(model=m, response=r, weight=0.0, status="error")
                for m, r in responses.items()
            ],
            common_ideas=[],
            contradictions=["All models failed to respond"],
            final_response="No consensus could be reached: all models failed.",
            mode=mode,
        )

    if len(valid_responses) == 1:
        model_name = list(valid_responses.keys())[0]
        resp = valid_responses[model_name]
        votes = []
        for m, r in responses.items():
            status = "ok" if m in valid_responses else "error"
            votes.append(
                ConsensusVote(
                    model=m,
                    response=r,
                    weight=1.0 if status == "ok" else 0.0,
                    status=status,
                )
            )
        return ConsensusResult(
            prompt=prompt,
            votes=votes,
            common_ideas=["Single model response -- no arbitration needed"],
            contradictions=[],
            final_response=resp,
            mode=mode,
        )

    chosen_arbiter = arbiter_model if arbiter_model and arbiter_model in models else models[0]
    arbiter_prompt = _build_arbiter_prompt(prompt, valid_responses, mode, strictness)
    ctx = DEEP_CTX * 2 if mode == "deep" else DEEP_CTX
    arbiter_raw = await generate_full(chosen_arbiter, arbiter_prompt, ctx, 180.0)
    parsed = _parse_arbiter_response(arbiter_raw)

    arbiter_votes = {v["model"]: v for v in parsed.get("votes", [])}
    votes = []
    for m, r in responses.items():
        is_error = r.startswith("[ERROR]") or r.startswith("[TIMEOUT]")
        av = arbiter_votes.get(m, {})
        votes.append(
            ConsensusVote(
                model=m,
                response=r,
                weight=av.get("weight", 0.5) if not is_error else 0.0,
                status="error" if is_error else "ok",
                agrees_with=av.get("agrees_with", []),
                disagrees_with=av.get("disagrees_with", []),
            )
        )

    return ConsensusResult(
        prompt=prompt,
        votes=votes,
        common_ideas=parsed.get("common_ideas", []),
        contradictions=parsed.get("contradictions", []),
        final_response=parsed.get("final_response", arbiter_raw),
        mode=mode,
    )
