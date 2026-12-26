import { useEffect } from 'react'

/** Sets the tab title and the meta description for the current page. */
export function useDocumentMeta({ title, description }) {
  useEffect(() => {
    document.title = title
    document.querySelector('meta[name="description"]')?.setAttribute('content', description)
  }, [title, description])
}
