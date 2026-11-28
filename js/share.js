// Partage d'un fichier généré par l'app.
// - sur iPhone : feuille de partage (Enregistrer dans Fichiers, Mail, Messages, AirDrop…)
// - sinon : téléchargement du fichier.

/** @returns {Promise<boolean>} false si l'utilisateur a fermé la feuille de partage sans rien faire. */
export async function shareFile(file) {
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return true;
    } catch (err) {
      if (err.name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}
