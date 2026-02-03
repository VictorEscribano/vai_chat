import React from 'react'

function ProgressBar({ value, max, color = 'bg-indigo-500', warn = 80, critical = 95 }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0
  let barColor = color
  if (pct >= critical) barColor = 'bg-red-500'
  else if (pct >= warn) barColor = 'bg-yellow-500'

  return (
    <div className="flex items-center gap-2 min-w-0">
      <div className="progress-bar flex-1">
        <div className={`h-full ${barColor} transition-all duration-500`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-dark-300 w-10 text-right shrink-0">{pct}%</span>
    </div>
  )
}

export default function SystemBar({ hardware }) {
  if (!hardware) {
    return (
      <div className="bg-dark-800 border-b border-dark-700 px-4 py-2 flex items-center gap-4 text-sm text-dark-400">
        Cargando info del sistema...
      </div>
    )
  }

  return (
    <div className="bg-dark-800 border-b border-dark-700 px-4 py-2 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
      {/* CPU */}
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-dark-400">CPU</span>
        <span className="text-dark-200 truncate max-w-[200px]" title={hardware.cpu_name}>
          {hardware.cpu_name}
        </span>
        <span className="text-dark-400">({hardware.cpu_cores} cores)</span>
      </div>

      {/* RAM */}
      <div className="flex items-center gap-2 min-w-[180px]">
        <span className="text-dark-400">RAM</span>
        <span className="text-dark-200">
          {(hardware.ram_total_gb - hardware.ram_available_gb).toFixed(1)}/{hardware.ram_total_gb} GB
        </span>
        <div className="w-20">
          <ProgressBar
            value={hardware.ram_total_gb - hardware.ram_available_gb}
            max={hardware.ram_total_gb}
          />
        </div>
      </div>

      {/* GPU */}
      {hardware.gpu_detected ? (
        <>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-green-400 text-xs">GPU</span>
            <span className="text-dark-200 truncate max-w-[200px]" title={hardware.gpu_name}>
              {hardware.gpu_name}
            </span>
          </div>
          {hardware.gpu_temp != null && (
            <div className="flex items-center gap-1">
              <span className="text-dark-400">Temp</span>
              <span className={`${hardware.gpu_temp >= 85 ? 'text-red-400' : hardware.gpu_temp >= 70 ? 'text-yellow-400' : 'text-dark-200'}`}>
                {hardware.gpu_temp}°C
              </span>
            </div>
          )}
          {hardware.gpu_utilization != null && (
            <div className="flex items-center gap-2 min-w-[140px]">
              <span className="text-dark-400">GPU</span>
              <div className="w-16">
                <ProgressBar value={hardware.gpu_utilization} max={100} color="bg-green-500" />
              </div>
            </div>
          )}
          {hardware.vram_used_mb != null && hardware.vram_total_mb != null && (
            <div className="flex items-center gap-2 min-w-[180px]">
              <span className="text-dark-400">VRAM</span>
              <span className="text-dark-200">
                {(hardware.vram_used_mb / 1024).toFixed(1)}/{(hardware.vram_total_mb / 1024).toFixed(1)} GB
              </span>
              <div className="w-16">
                <ProgressBar value={hardware.vram_used_mb} max={hardware.vram_total_mb} color="bg-purple-500" />
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="flex items-center gap-2">
          <span className="text-dark-500">GPU</span>
          <span className="text-dark-500">No detectada</span>
        </div>
      )}
    </div>
  )
}
