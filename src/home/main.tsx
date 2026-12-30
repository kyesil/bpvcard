import { hydrateRoot } from 'react-dom/client'
import { HomePage } from './page'

hydrateRoot(document.getElementById('root')!, <HomePage locale={document.documentElement.lang === 'en' ? 'en' : 'tr'} />)
