import { Route, Routes, Navigate } from 'react-router-dom'
import { Suspense, lazy } from 'react'
import ProtectedRoute from '@/auth/ProtectedRoute'
import AdminRoute from '@/auth/AdminRoute'
import { useI18n } from '@/i18n/I18nContext'
import { typeByEnglishLabel } from '@/i18n/catalog'
import { catalogPath } from '@/utils/catalogPath'

const MainLayout = lazy(() => import('./layouts/MainLayout'))
const Home = lazy(() => import('./pages/Home'))
const Materials = lazy(() => import('./pages/Materials'))
// Split forum list and thread into separate chunks to improve cold-start
const Forum = lazy(() => import('./pages/Forum'))
const ForumThreadPage = lazy(() => import('./pages/Forum').then((m) => ({ default: m.ForumThreadPage })))
const MyMaterials = lazy(() => import('./pages/MyMaterials'))
const SavedMaterials = lazy(() => import('./pages/SavedMaterials'))
const Settings = lazy(() => import('./pages/Settings'))
const News = lazy(() => import('./pages/News'))
const About = lazy(() => import('./pages/About'))
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const NotFound = lazy(() => import('./pages/NotFound'))
const AdminMaterials = lazy(() => import('./pages/admin/AdminMaterials'))

// Addresses of former sections: each is now a filter of the catalogue
const SECTIONS = [
  ['materials/notes', 'Lesson notes'],
  ['materials/presentations', 'Presentation'],
  ['materials/programs', 'Curriculum'],
]

export default function App() {
  const { t } = useI18n()
  return (
    <Suspense fallback={<div className="wrap py-10" role="status">{t('app.loading')}</div>}>
      <Routes>
        <Route path="/" element={<MainLayout />}>
          <Route index element={<Home />} />
          <Route path="materials" element={<Materials />} />
          {SECTIONS.map(([path, type]) => (
            <Route key={path} path={path} element={<Navigate to={catalogPath({ type: typeByEnglishLabel(type) })} replace />} />
          ))}

          <Route path="experience/forum" element={<Forum />} />
          <Route path="experience/forum/:id" element={<ForumThreadPage />} />
          <Route path="experience/best-practices" element={<Navigate to="/experience/forum" replace />} />
          <Route element={<ProtectedRoute />}>
            <Route path="account/my" element={<MyMaterials />} />
            <Route path="account/saved" element={<SavedMaterials />} />
            <Route path="account/settings" element={<Settings />} />
          </Route>

          <Route element={<AdminRoute />}>
            <Route path="admin/materials" element={<AdminMaterials />} />
          </Route>

          <Route path="news" element={<News />} />
          <Route path="about" element={<About />} />
          <Route path="contacts" element={<Navigate to="/about" replace />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
