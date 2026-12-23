const NAME = ".ref-name, .cloud-vendor, .arena-model a"

// The row that shows `name` inside the group, or the group itself when no row does.
function findRow(anchor: HTMLElement, name: string): HTMLElement {
  const scope = anchor.tagName === "H2" ? anchor.closest("section") ?? anchor : anchor
  for (const element of scope.querySelectorAll(NAME)) {
    const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    while (texts.nextNode()) {
      if (texts.currentNode.textContent?.trim() === name) return element.closest<HTMLElement>("li, tr") ?? anchor
    }
  }
  return anchor
}

function reveal(element: HTMLElement) {
  const tall = element.offsetHeight > window.innerHeight * 0.6
  element.scrollIntoView({ block: tall || /^H\d$/.test(element.tagName) ? "start" : "center" })
}

// Scrolls to an entry and marks it. The page may still be loading, and content above the entry can
// arrive after the first scroll, so keep it in place briefly, until the reader scrolls or types.
export function locate(anchorId: string, name: string): () => void {
  const started = performance.now()
  let frame = 0
  let found: HTMLElement | null = null
  let top = 0
  let foundAt = 0
  const events = ["wheel", "touchmove", "pointerdown", "keydown"] as const
  const stop = () => {
    cancelAnimationFrame(frame)
    events.forEach((event) => window.removeEventListener(event, interrupt))
  }
  // The key press that opened the result is still on its way to the window, and is not an interruption.
  const interrupt = (event: Event) => { if (event.timeStamp > started) stop() }
  const step = () => {
    const now = performance.now()
    const anchor = document.getElementById(anchorId)
    if (anchor && anchor.offsetParent !== null) {
      const row = findRow(anchor, name)
      const moved = found !== null && Math.abs(row.getBoundingClientRect().top - top) > 2
      if (row !== found || moved) {
        if (row !== found) {
          document.querySelector("[data-found]")?.removeAttribute("data-found")
          row.dataset.found = ""
          row.tabIndex = -1
          row.focus({ preventScroll: true })
          foundAt = now
        }
        found = row
        reveal(row)
        top = row.getBoundingClientRect().top
      }
    }
    if (now - (found ? foundAt : started) < (found ? 2000 : 10000)) frame = requestAnimationFrame(step)
    else stop()
  }
  events.forEach((event) => window.addEventListener(event, interrupt, { passive: true }))
  frame = requestAnimationFrame(step)
  return stop
}
