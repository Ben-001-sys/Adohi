import React from 'react'

export const QuoteBlock: React.FC<{ quote?: string | null; attribution?: string | null }> = ({ quote, attribution }) => {
  if (!quote) return null
  return (
    <blockquote>
      <p>{quote}</p>
      {attribution ? <cite>{attribution}</cite> : null}
    </blockquote>
  )
}
