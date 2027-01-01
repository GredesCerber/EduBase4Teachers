import React from 'react'

type Props = {
  title?: string
  description?: string
  className?: string
  headerRight?: React.ReactNode
  children: React.ReactNode
}

export default function Section({ title, description, className = '', headerRight, children }: Props) {
  return (
    <section className={`panel ${className}`}>
      {(title || description || headerRight) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            {title ? <h2 className="text-2xl">{title}</h2> : null}
            {description ? <p className="mt-1.5 max-w-2xl text-soft">{description}</p> : null}
          </div>
          {headerRight}
        </div>
      )}
      {children}
    </section>
  )
}
