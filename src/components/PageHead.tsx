import { useEffect, type ReactNode } from 'react'

const SITE = 'EduBase4Teachers'

/** Title of the browser tab: the page first, as tabs are cut off at the end. */
export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} - ${SITE}` : SITE
  }, [title])
}

type Props = {
  title: string
  text?: ReactNode
  /** Buttons on the right of the title. */
  actions?: ReactNode
  children?: ReactNode
}

/** Yellow top of a page: its title and what is used first on it (search, tabs). */
export default function PageHead({ title, text, actions, children }: Props) {
  usePageTitle(title)
  return (
    <div className="bg-sun">
      <div className="wrap pt-5 pb-7 md:pt-7 md:pb-9">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h1 className="min-w-0 break-words text-[2.1rem] leading-[1.05] md:text-5xl md:leading-[1.05] font-extrabold tracking-[-0.035em]">{title}</h1>
          {actions}
        </div>
        {text && <p className="mt-3 max-w-2xl text-lg">{text}</p>}
        {children && <div className="mt-5 md:mt-6">{children}</div>}
      </div>
    </div>
  )
}
