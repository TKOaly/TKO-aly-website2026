import AdminSidebar from "@/components/AdminSidebar/AdminSidebar"
import Navbar from "@/components/Navbar"

import styles from "./admin.module.css"

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <>
      <Navbar />
      <div className={styles.admin}>
        <AdminSidebar />
        <div className={styles.content}>{children}</div>
      </div>
    </>
  )
}
