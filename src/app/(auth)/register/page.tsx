import { redirect } from 'next/navigation'

/** /register -> mặc định mở form sinh viên */
export default function RegisterIndex() {
  redirect('/register/student')
}
