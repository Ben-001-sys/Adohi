import React from 'react'

export const EmbedBlock: React.FC<{ url?: string | null; caption?: string | null }> = ({ url, caption }) => {
  if (!url) return null
  return (
    <figure>
      <a href={url}>{url}</a>
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  )
}
