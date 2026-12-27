;(() => {
  let choice
  try { choice = localStorage.getItem('gradeflow.theme') } catch { /* Mode système */ }
  const theme = ['light', 'dark'].includes(choice) ? choice : 'system'
  document.documentElement.dataset.theme = theme
  document.documentElement.classList.toggle('dark',
    theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches))
})()
