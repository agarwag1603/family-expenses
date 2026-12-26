import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'
import { money } from './utils'
import { PALETTE } from './config'

export const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim()
export const tooltip = { backgroundColor: '#171a2e', borderWidth: 0, textStyle: { color: '#fff' }, valueFormatter: v => v == null ? '' : money(+v) }
export const axis = () => ({ axisLine: { show: false }, axisTick: { show: false }, splitLine: { lineStyle: { color: css('--line') } } })

export default function Chart({ option, height = 270, minWidth, onClick }) {
  const el = useRef(null), chart = useRef(null), click = useRef(onClick)
  click.current = onClick
  useEffect(() => {
    chart.current = echarts.init(el.current)
    chart.current.on('click', p => click.current?.(p))
    const observer = new ResizeObserver(() => chart.current.resize())
    observer.observe(el.current)
    return () => { observer.disconnect(); chart.current.dispose() }
  }, [])
  useEffect(() => {
    chart.current.setOption({ color: PALETTE, textStyle: { fontFamily: 'Plus Jakarta Sans Variable, sans-serif', color: css('--mute') }, ...option }, true)
  })
  return <div className="scroll"><div ref={el} className="chart" style={{ height, minWidth }} /></div>
}

export function Donut({ data, colours, onClick }) {
  const list = Object.entries(data).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1])
  if (!list.length) return <p className="sub">Nothing recorded for these dates.</p>
  const total = list.reduce((t, x) => t + x[1], 0)
  return <Chart onClick={onClick} option={{
    tooltip,
    legend: { type: 'scroll', bottom: 0, icon: 'circle', textStyle: { color: css('--mute') } },
    title: { text: money(total), left: 'center', top: '36%', textStyle: { fontSize: 15, color: css('--ink') } },
    series: [{ type: 'pie', radius: ['52%', '74%'], center: ['50%', '42%'], label: { show: false },
      itemStyle: { borderRadius: 6, borderColor: css('--card'), borderWidth: 3 },
      data: list.map(([name, value], i) => ({ name, value: +value.toFixed(2), itemStyle: { color: colours?.[name] || PALETTE[i % PALETTE.length] } })) }],
  }} />
}
