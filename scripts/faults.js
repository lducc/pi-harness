// Runs inside a page for shoot.py and returns one line per thing that is measurably broken at this width.
(width) => {
  const found = new Map()
  const box = (e) => e.getBoundingClientRect()
  const px = parseFloat

  const words = (e) => (e.innerText || e.placeholder || e.alt || '').trim()
  const firstLine = (e, length) => words(e).split('\n')[0].slice(0, length)
  const hasText = (e) => [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.data.trim()) && words(e)
  const clips = (e) => getComputedStyle(e).overflowX !== 'visible'

  function parents(e) {
    const list = []
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) list.push(p)
    return list
  }

  // Things scrolled out of a slider or a wide table are not on screen.
  function isShown(e) {
    const r = box(e)
    const visible = e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })
    const scrolledAway = (p) => clips(p) && (r.left >= box(p).right - 1 || r.right <= box(p).left + 1)
    return r.width > 1 && r.height > 1 && visible && !parents(e).some(scrolledAway)
  }

  // Taken out of the flow, shifted, or pulled out with a negative margin.
  function isMovedOnPurpose(e) {
    const s = getComputedStyle(e)
    return /absolute|fixed|sticky/.test(s.position) || s.transform !== 'none' || px(s.marginLeft) < 0 || px(s.marginRight) < 0
  }

  // The same fault on the same kind of element is counted, not repeated.
  function report(e, what) {
    const key = e.tagName + e.className + what
    if (found.has(key)) found.get(key).more++
    else found.set(key, { line: `${e.tagName.toLowerCase()} "${firstLine(e, 40)}" ${what}`, more: 0 })
  }

  function checkCutOff(e) {
    const s = getComputedStyle(e)
    const hidden = s.overflowX === 'hidden' && s.textOverflow !== 'ellipsis'
    if (hasText(e) && hidden && e.clientWidth > 20 && e.scrollWidth > e.clientWidth + 4) report(e, 'is cut off')
  }

  function checkSticksOut(e) {
    if (e.matches('img, video')) return
    const r = box(e)
    let child = e
    for (const p of parents(e)) {
      if (isMovedOnPurpose(child) || clips(p)) return
      child = p
      const s = getComputedStyle(p)
      if (/inline|contents/.test(s.display)) continue
      const right = box(p).right - px(s.paddingRight) - px(s.borderRightWidth)
      const left = box(p).left + px(s.paddingLeft) + px(s.borderLeftWidth)
      const out = Math.max(r.right - right, left - r.left)
      if (out > 5) return report(e, `sticks out of its place by ${Math.round(out)} px`)
    }
  }

  function checkOverlaps(elements) {
    const isLine = (e) => hasText(e) && words(e).length > 2 && getComputedStyle(e).display !== 'inline' && ![e, ...parents(e)].some(isMovedOnPurpose)
    const lines = elements.filter(isLine).slice(0, 400).map((e) => {
      const text = document.createRange()
      text.selectNodeContents(e)
      return { e, r: text.getBoundingClientRect() }
    })
    lines.forEach((a, i) => {
      for (const b of lines.slice(i + 1)) {
        if (a.e.contains(b.e) || b.e.contains(a.e)) continue
        const across = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left)
        const down = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
        if (across > -2 && down > Math.min(a.r.height, b.r.height) / 2) report(a.e, `runs into "${firstLine(b.e, 30)}"`)
      }
    })
  }

  const checked = [...document.body.querySelectorAll('*')].filter(
    (e) => !e.closest('svg *') && (hasText(e) || e.matches('button, input, select, textarea, img, video')) && isShown(e),
  )
  const pageWidth = document.documentElement.scrollWidth
  if (pageWidth > width + 1) found.set('page', { line: `the page is ${pageWidth} wide`, more: 0 })
  if (!document.querySelector('meta[name=viewport]')) found.set('viewport', { line: 'no viewport tag, so a phone shows this page tiny', more: 0 })
  for (const e of checked) {
    if (e.tagName === 'IMG' && e.complete && !e.naturalWidth) report(e, 'is a missing picture')
    checkCutOff(e)
    checkSticksOut(e)
  }
  checkOverlaps(checked)
  const small = checked.filter((e) => hasText(e) && px(getComputedStyle(e).fontSize) < 12).length
  if (small) found.set('small', { line: `${small} texts are smaller than 12 px`, more: 0 })

  return [...found.values()].map(({ line, more }) => (more ? `${line}, and ${more} more like it` : line))
}
