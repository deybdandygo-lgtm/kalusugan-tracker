import { Construction } from 'lucide-react'

export default function Placeholder({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-3xl rounded-2xl bg-white p-8 text-center shadow-sm">
      <Construction className="mx-auto mb-3 text-slate-400" size={36} />
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="text-slate-500">Coming soon — the profile module is built first.</p>
    </div>
  )
}
