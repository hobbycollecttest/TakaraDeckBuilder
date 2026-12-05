// Pages that are plain HTML (the home page and the guides) get the sign-in button from here.
import { createRoot } from 'react-dom/client'
import AccountChip from './AccountChip'

for (const slot of document.querySelectorAll('[data-account]')) createRoot(slot).render(<AccountChip />)
