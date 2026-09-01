import React from 'react'

export const GalleryBlock: React.FC<{ heading?: string | null }> = ({ heading }) => {
  return <section>{heading ? <h2>{heading}</h2> : <p>Gallery</p>}</section>
}
