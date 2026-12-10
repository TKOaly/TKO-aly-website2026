import PageHeader from "@/components/PageHeader/PageHeader"
import { getAsyncTranslation } from "@/app/i18n"
import { readVersioned } from "@/lib/dataStore"
import NavAdminClient from "./NavAdminClient"

const NavigationManagementPage = async ({
  params,
}: {
  params: Promise<{ lang: string }>
}) => {
  const { lang } = await params
  const { t } = await getAsyncTranslation(lang)

  const { data: navbarData, version } = await readVersioned("navbar")

  return (
    <main
      id="main-content"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "1rem",
        maxWidth: "800px",
        margin: "0 auto",
        padding: "var(--admin-page-padding, 2rem)",
      }}
    >
      <PageHeader
        title={t("admin.navigation.title", {
          defaultValue: "Navigation Management",
        })}
      />
      <div style={{ marginTop: "2rem" }}>
        <NavAdminClient initialData={navbarData} initialVersion={version} />
      </div>
    </main>
  )
}

export default NavigationManagementPage
