import { Zap } from 'lucide-react'

export default function Logo({ size = 'default', className = '' }) {
  const sizes = {
    sm: { icon: 'h-5 w-5', text: 'text-lg', tracking: 'tracking-wide' },
    default: { icon: 'h-6 w-6', text: 'text-xl', tracking: 'tracking-wide' },
    lg: { icon: 'h-8 w-8', text: 'text-2xl', tracking: 'tracking-wider' },
    xl: { icon: 'h-10 w-10', text: 'text-3xl', tracking: 'tracking-widest' },
  }

  const s = sizes[size] || sizes.default

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="relative">
        <div className="absolute inset-0 bg-cyan-400/30 blur-lg rounded-full" />
        <div className="relative bg-gradient-to-br from-indigo-600 to-cyan-400 p-1.5 rounded-lg">
          <Zap className={`${s.icon} text-white fill-white`} />
        </div>
      </div>
      <span className={`${s.text} font-bold ${s.tracking} bg-gradient-to-r from-indigo-600 via-indigo-500 to-cyan-400 bg-clip-text text-transparent select-none`}>
        ElectronyOS
      </span>
    </div>
  )
}
