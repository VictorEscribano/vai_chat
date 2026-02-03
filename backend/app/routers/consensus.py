from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.services.consensus import (
    _get_params,
    _build_conversation_prompt,
    _build_first_round_prompt,
    _build_debate_prompt,
    run_final_consensus,
    check_convergence,
    evaluate_outliers,
    CONVERGENCE_THRESHOLD,
    MAX_DEBATE_ROUNDS,
)
from app.models.schemas import KillEvent
from app.services.ollama import generate_stream, list_local_models
from app.services.database import save_consensus, get_history, get_consensus_by_id, delete_consensus
import asyncio
import json

router = APIRouter(prefix="/api/consensus", tags=["consensus"])


@router.get("/history")
async def consensus_history(limit: int = 50):
    entries = await get_history(limit)
    return [e.model_dump() for e in entries]


@router.get("/history/{consensus_id}")
async def get_consensus_detail(consensus_id: int):
    result = await get_consensus_by_id(consensus_id)
    if not result:
        return {"error": "Not found"}
    return result.model_dump()


@router.delete("/history/{consensus_id}")
async def delete_consensus_entry(consensus_id: int):
    deleted = await delete_consensus(consensus_id)
    if not deleted:
        return {"error": "Not found"}
    return {"ok": True}


@router.websocket("/ws/stream")
async def consensus_stream(websocket: WebSocket):
    await websocket.accept()
    cancel_event = asyncio.Event()
    force_consensus = asyncio.Event()
    # Set of model names killed mid-stream by the user
    mid_stream_kills: set[str] = set()
    # Map of model name -> asyncio.Task for cancellation
    model_tasks: dict[str, asyncio.Task] = {}

    async def listen_for_actions():
        try:
            while True:
                raw = await websocket.receive_text()
                data = json.loads(raw)
                if data.get("action") == "cancel":
                    cancel_event.set()
                    # Cancel all running model tasks immediately
                    for task in model_tasks.values():
                        if not task.done():
                            task.cancel()
                    break
                elif data.get("action") == "respuesta_ya":
                    force_consensus.set()
                elif data.get("action") == "kill_model":
                    model_name = data.get("model")
                    if model_name:
                        mid_stream_kills.add(model_name)
                        # Cancel the model's streaming task immediately
                        task = model_tasks.get(model_name)
                        if task and not task.done():
                            task.cancel()
        except Exception:
            pass

    try:
        while True:
            raw = await websocket.receive_text()
            data = json.loads(raw)

            if data.get("action") == "cancel":
                cancel_event.set()
                await websocket.send_text(json.dumps({"type": "cancelled"}))
                continue

            if data.get("action") == "execute":
                cancel_event.clear()
                force_consensus.clear()
                prompt = data["prompt"]
                models = list(data["models"])
                mode = data.get("mode", "fast")
                conversation_history = data.get("conversation_history", [])
                arbiter_model = data.get("arbiter_model", None)
                strictness = float(data.get("strictness", 0.5))
                ctx, timeout = _get_params(mode)

                # Start background listener for cancel/respuesta_ya during debate
                listener = asyncio.create_task(listen_for_actions())

                await websocket.send_text(
                    json.dumps({"type": "start", "models": models, "mode": mode})
                )

                debate_rounds = []
                killed_models = []
                active_models = list(models)

                # Track how many times each model has been respawned (for unique naming)
                respawn_counts: dict[str, int] = {}

                for round_num in range(1, MAX_DEBATE_ROUNDS + 1):
                    if cancel_event.is_set():
                        break

                    await websocket.send_text(
                        json.dumps({
                            "type": "debate_round_start",
                            "round": round_num,
                            "models": active_models,
                        })
                    )

                    # Collect responses for this round
                    model_responses: dict[str, list[str]] = {
                        m: [] for m in active_models
                    }

                    async def stream_model_debate(model: str, rnd: int):
                        try:
                            # Build prompt based on round
                            if rnd == 1:
                                p = _build_first_round_prompt(
                                    prompt, model, active_models,
                                    conversation_history or None,
                                )
                            else:
                                p = _build_debate_prompt(
                                    prompt,
                                    model,
                                    debate_rounds,
                                    [km for km in killed_models],
                                    conversation_history or None,
                                    all_models=active_models,
                                )

                            await websocket.send_text(
                                json.dumps({
                                    "type": "model_status",
                                    "model": model,
                                    "status": "loading",
                                })
                            )
                            async for token in generate_stream(model, p, ctx, timeout):
                                if cancel_event.is_set() or model in mid_stream_kills:
                                    return
                                model_responses[model].append(token)
                                await websocket.send_text(
                                    json.dumps({
                                        "type": "token",
                                        "model": model,
                                        "token": token,
                                    })
                                )
                            await websocket.send_text(
                                json.dumps({
                                    "type": "model_status",
                                    "model": model,
                                    "status": "ok",
                                })
                            )
                        except asyncio.CancelledError:
                            # Task was cancelled by a mid-stream kill — just stop silently
                            return
                        except Exception as e:
                            model_responses[model].append(f"[ERROR] {str(e)}")
                            await websocket.send_text(
                                json.dumps({
                                    "type": "model_status",
                                    "model": model,
                                    "status": "error",
                                    "error": str(e),
                                })
                            )

                    # Run all models in parallel for this round
                    model_tasks.clear()
                    for m in active_models:
                        model_tasks[m] = asyncio.create_task(stream_model_debate(m, round_num))
                    await asyncio.gather(*model_tasks.values(), return_exceptions=True)

                    if cancel_event.is_set():
                        break

                    # Process any mid-stream kills that happened during this round
                    for target in list(mid_stream_kills):
                        if target not in active_models:
                            continue

                        base_model = target.split(" (v")[0]
                        respawn_counts[base_model] = respawn_counts.get(base_model, 0) + 1
                        replacement = f"{base_model} (v{respawn_counts[base_model] + 1})"

                        kill_event = {
                            "model": target,
                            "reason": "Eliminado manualmente por el usuario",
                            "replacement": replacement,
                            "round": round_num,
                        }
                        killed_models.append(kill_event)

                        active_models = [
                            m for m in active_models if m != target
                        ]
                        active_models.append(replacement)

                        await websocket.send_text(
                            json.dumps({
                                "type": "model_killed",
                                **kill_event,
                            })
                        )
                    mid_stream_kills.clear()

                    # Collect full text responses (only from surviving models)
                    round_responses = {
                        m: "".join(tokens)
                        for m, tokens in model_responses.items()
                        if "".join(tokens).strip()
                    }
                    debate_rounds.append({
                        "round": round_num,
                        "responses": round_responses,
                    })

                    await websocket.send_text(
                        json.dumps({
                            "type": "debate_round_end",
                            "round": round_num,
                            "model_count": len(active_models),
                        })
                    )

                    # If user forced consensus, break after this round
                    if force_consensus.is_set():
                        await websocket.send_text(
                            json.dumps({
                                "type": "debate_status",
                                "status": "forced_stop",
                                "round": round_num,
                            })
                        )
                        break

                    # Don't evaluate convergence/outliers on the last possible round
                    if round_num >= MAX_DEBATE_ROUNDS:
                        break

                    # Check convergence
                    effective_arbiter = arbiter_model if arbiter_model and arbiter_model in active_models else active_models[0]
                    score = await check_convergence(effective_arbiter, round_responses)

                    await websocket.send_text(
                        json.dumps({
                            "type": "convergence_check",
                            "round": round_num,
                            "score": score,
                        })
                    )

                    if score >= CONVERGENCE_THRESHOLD:
                        await websocket.send_text(
                            json.dumps({
                                "type": "debate_status",
                                "status": "converged",
                                "round": round_num,
                                "score": score,
                            })
                        )
                        break

                    # Check for outliers to kill (only after round 1+)
                    if len(active_models) > 2:
                        outliers = await evaluate_outliers(
                            effective_arbiter, round_responses, strictness,
                            original_prompt=prompt,
                        )
                        for outlier in outliers:
                            killed_model = outlier["model"]
                            if killed_model not in active_models:
                                continue

                            # Respawn same model with a new identity
                            base_model = killed_model.split(" (v")[0]
                            respawn_counts[base_model] = respawn_counts.get(base_model, 0) + 1
                            replacement = f"{base_model} (v{respawn_counts[base_model] + 1})"

                            kill_event = {
                                "model": killed_model,
                                "reason": outlier["reason"],
                                "replacement": replacement,
                                "round": round_num,
                            }
                            killed_models.append(kill_event)

                            active_models = [
                                m for m in active_models if m != killed_model
                            ]
                            active_models.append(replacement)

                            await websocket.send_text(
                                json.dumps({
                                    "type": "model_killed",
                                    **kill_event,
                                })
                            )

                        # Ensure at least 2 models remain
                        if len(active_models) < 2:
                            break

                    if len(active_models) < 2:
                        break

                    # Check again if user forced consensus during evaluation
                    if force_consensus.is_set():
                        await websocket.send_text(
                            json.dumps({
                                "type": "debate_status",
                                "status": "forced_stop",
                                "round": round_num,
                            })
                        )
                        break

                # Cancel the listener
                listener.cancel()

                if cancel_event.is_set():
                    await websocket.send_text(json.dumps({"type": "cancelled"}))
                    continue

                # Final consensus
                await websocket.send_text(
                    json.dumps({"type": "phase", "phase": "consensus"})
                )

                # Use last round's responses for final arbiter
                final_responses = (
                    debate_rounds[-1]["responses"] if debate_rounds else {}
                )
                result = await run_final_consensus(
                    prompt, final_responses, active_models, mode,
                    arbiter_model=arbiter_model, strictness=strictness,
                )
                result.debate_rounds = len(debate_rounds)
                result.killed_models = [
                    KillEvent(**km) for km in killed_models
                ]
                result.debate_history = debate_rounds

                # Save to DB
                row_id = await save_consensus(result)
                result.id = row_id

                await websocket.send_text(
                    json.dumps({"type": "result", "data": result.model_dump()})
                )

    except WebSocketDisconnect:
        pass
    except Exception as e:
        try:
            await websocket.send_text(
                json.dumps({"type": "error", "error": str(e)})
            )
        except Exception:
            pass
