import { createRoot } from 'react-dom/client'
import { PrintPage } from './page'

// Sunucu, kartın herkese açık bilgilerini sayfanın içine JSON olarak yazar.
const data = JSON.parse(document.getElementById('veri')!.textContent!)

createRoot(document.getElementById('root')!).render(<PrintPage {...data} />)
