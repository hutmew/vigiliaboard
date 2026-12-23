import { Fragment } from 'react'

/** A file path or URL that may wrap after a slash but never inside a name. */
export function PathText({ path }: { path: string }) {
  const parts = path.split('/')
  return parts.map((part, i) => (
    <Fragment key={i}>
      {part}
      {i < parts.length - 1 && (
        <>
          /<wbr />
        </>
      )}
    </Fragment>
  ))
}
