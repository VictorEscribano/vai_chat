Coloca aqui los archivos de audio:

1. halo_consensus.mp3
   - Primeros 9 segundos del coro de Halo
   - Se reproduce cuando se alcanza un consenso
   - Fuente: https://www.youtube.com/watch?v=7HKBFKmSFow

2. skyrim_kill.mp3
   - Sonido de mision nueva de Skyrim
   - Se reproduce cuando una IA es eliminada del debate
   - Fuente: https://www.youtube.com/watch?v=hPYEsBwHPlM

Los archivos no se incluyen por copyright.
Puedes descargarlos y recortarlos con herramientas como yt-dlp + ffmpeg:

  yt-dlp -x --audio-format mp3 "https://www.youtube.com/watch?v=7HKBFKmSFow" -o halo_full.mp3
  ffmpeg -i halo_full.mp3 -t 9 -c copy halo_consensus.mp3

  yt-dlp -x --audio-format mp3 "https://www.youtube.com/watch?v=hPYEsBwHPlM" -o skyrim_kill.mp3
