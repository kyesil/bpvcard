import { getRequestListener } from '@hono/node-server'
import { routes } from './routes'

/** Yerel geliştirme ve npm start bunu kullanır. */
export const app = routes
/** Vercel fonksiyonunun giriş noktası. */
export default getRequestListener(routes.fetch, { overrideGlobalObjects: false })
