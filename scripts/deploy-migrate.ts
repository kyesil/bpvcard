// Vercel derlemesinin son adımı. Yalnızca canlı yayında çalışır, önizleme derlemeleri canlı veritabanını değiştirmez.
if (process.env.VERCEL_ENV === 'production') await import('./migrate')
else console.log('Canlı yayın değil, veritabanı geçişi atlandı.')

export {}
