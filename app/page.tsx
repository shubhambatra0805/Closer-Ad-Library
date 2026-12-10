import React from 'react'
import VideoQuery from '../components/VideoQuery'

export default function Page(): React.ReactElement {
  return (
    // Single-task form: centered readable column so space is balanced on both sides
    <div className="mx-auto w-full max-w-3xl">
      <VideoQuery />
    </div>
  )
}
