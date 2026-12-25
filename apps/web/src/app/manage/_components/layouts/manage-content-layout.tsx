import ManageFilters from '@/app/manage/_components/manage-filters'
import ManageHeading from '@/app/manage/_components/manage-heading'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import Link from 'next/link'
import { Fragment } from 'react'

interface ManageContentLayoutProps {
  children: React.ReactNode
  breadcrumbs?: { name: string; href: string }[]
  heading?: string
  description?: string
  hasManageFilters?: boolean
}

export default function ManageContentLayout({
  children,
  breadcrumbs = [],
  heading,
  description,
  hasManageFilters = true,
}: ManageContentLayoutProps) {
  return (
    <div className="px-4 py-8 sm:px-8">
      {breadcrumbs.length > 0 ? (
        <Breadcrumb>
          <BreadcrumbList>
            {breadcrumbs.map((breadcrumb, index) => {
              const isLastBreadcrumb = index === breadcrumbs.length - 1
              return (
                <Fragment key={`${breadcrumb.href}-${index}`}>
                  <BreadcrumbItem>
                    {isLastBreadcrumb ? (
                      <BreadcrumbPage>{breadcrumb.name}</BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink asChild>
                        <Link href={breadcrumb.href}>{breadcrumb.name}</Link>
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                  {!isLastBreadcrumb && <BreadcrumbSeparator />}
                </Fragment>
              )
            })}
          </BreadcrumbList>
        </Breadcrumb>
      ) : null}

      <div className="space-y-4">
        <ManageHeading heading={heading} description={description} />
        {hasManageFilters && <ManageFilters />}
      </div>

      {children}
    </div>
  )
}
