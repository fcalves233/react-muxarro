import { Fragment } from 'react'

const MARKS = /(\*\*.+?\*\*|\*.+?\*|==.+?==|\n)/

/** Renders the marks allowed in copy.jsx: **bold**, *accent*, ==highlight== and line breaks. */
function RichText({ children }) {
  return children.split(MARKS).map((part, index) => {
    if (part === '\n') return <br key={index} />
    if (/^\*\*.+\*\*$/.test(part)) return <strong key={index}>{part.slice(2, -2)}</strong>
    if (/^\*.+\*$/.test(part)) return <em key={index}>{part.slice(1, -1)}</em>
    if (/^==.+==$/.test(part)) return <span className="hl" key={index}>{part.slice(2, -2)}</span>
    return <Fragment key={index}>{part}</Fragment>
  })
}

export default RichText
