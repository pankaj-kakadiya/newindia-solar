import type {Viewport} from 'next'
import AdminGuard from '../../components/admin/AdminGuard'
import AdminShell from '../../components/admin/AdminShell'

// Staff can zoom and copy in the admin panel (phone numbers, order details); only the public site is locked.
export const viewport:Viewport={width:'device-width',initialScale:1,themeColor:'#0b3a30'}

export default function AdminLayout({children}:{children:React.ReactNode}){return <AdminGuard><AdminShell>{children}</AdminShell></AdminGuard>}
