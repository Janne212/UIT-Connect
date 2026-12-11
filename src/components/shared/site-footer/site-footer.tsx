import Footer from '@/components/ui/footer/footer'
import { FOOTER_COLUMNS, FOOTER_CONTACTS, FOOTER_SOCIALS, SITE } from '@/constants/site'

/** Footer dùng chung toàn trang (nội dung lấy từ src/constants/site.ts) */
export default function SiteFooter() {
  return (
    <Footer
      logoSrc="/logo.svg"
      logoDarkSrc="/logo-white.svg"
      description={SITE.description}
      socials={FOOTER_SOCIALS}
      columns={FOOTER_COLUMNS}
      contacts={FOOTER_CONTACTS}
      copyright={SITE.copyright}
    />
  )
}
