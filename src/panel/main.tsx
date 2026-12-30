import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { Forgot, Invite, Reset, SignIn, SignUp } from './account'
import { Crash, Home, OrganizationLayout, Shell } from './app'
import { CardEditor } from './card-editor'
import { Cards } from './cards'
import { Managers } from './managers'
import { Notice } from './notice'
import { NewOrganization, OrganizationSettings } from './organization'

const router = createBrowserRouter([{ errorElement: <Crash />, children: [
  { path: '/giris', element: <SignIn /> },
  { path: '/kayit', element: <SignUp /> },
  { path: '/sifre-unuttum', element: <Forgot /> },
  { path: '/sifre-yenile', element: <Reset /> },
  { path: '/davet/:id', element: <Invite /> },
  {
    element: <Shell />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/yeni-organizasyon', element: <NewOrganization /> },
      {
        path: '/o/:org',
        element: <OrganizationLayout />,
        children: [
          { path: 'kartlar', element: <Cards /> },
          { path: 'kartlar/:id', element: <CardEditor /> },
          { path: 'organizasyon', element: <OrganizationSettings /> },
          { path: 'yoneticiler', element: <Managers /> },
          { path: '*', element: <Navigate to="/" replace /> },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
] }], { basename: '/panel' })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
      <Notice />
    </QueryClientProvider>
  </StrictMode>,
)
