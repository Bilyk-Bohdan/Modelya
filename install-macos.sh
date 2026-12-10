#!/bin/sh
# Installateur macOS pour Modelya (Apple Silicon & Intel)
# Télécharge la dernière version depuis GitHub Releases sans quarantaine Safari
# afin que Modelya.app s'ouvre directement au double-clic.
#
# Utilisation :
#   curl -fsSL https://raw.githubusercontent.com/Bilyk-Bohdan/Modelya/main/install-macos.sh | sh

set -eu

REPO="Bilyk-Bohdan/Modelya"
APP_NAME="Modelya.app"

if [ "$(uname -s)" != "Darwin" ]; then
  echo "Erreur : ce script est destiné uniquement à macOS." >&2
  exit 1
fi

ARCH="$(uname -m)"
if [ "$ARCH" = "x86_64" ]; then
  # Si le Terminal tourne sous Rosetta sur un Mac Apple Silicon, préférer la version native arm64
  if [ "$(sysctl -in sysctl.proc_translated 2>/dev/null || echo 0)" = "1" ]; then
    ARCH="arm64"
  fi
fi

case "$ARCH" in
  arm64|aarch64)
    PORTABLE_NAME="macos-aarch64-portable"
    ARCH_LABEL="Apple Silicon (M1–M4)"
    ;;
  x86_64)
    PORTABLE_NAME="macos-x64-portable"
    ARCH_LABEL="Intel (x64)"
    ;;
  *)
    echo "Erreur : architecture macOS non prise en charge ($ARCH)." >&2
    exit 1
    ;;
esac

if [ -n "${MODELYA_VERSION:-}" ]; then
  VERSION="${MODELYA_VERSION#v}"
  TAG="v${VERSION}"
else
  echo "Recherche de la dernière version de Modelya..."
  LATEST_URL="$(curl -fsSL -o /dev/null -w '%{url_effective}' "https://github.com/${REPO}/releases/latest")"
  TAG="${LATEST_URL##*/}"
  VERSION="${TAG#v}"
  if [ -z "$VERSION" ] || [ "$TAG" = "releases" ] || [ "$TAG" = "latest" ]; then
    echo "Erreur : impossible de déterminer la dernière version sur GitHub." >&2
    exit 1
  fi
fi

ARCHIVE_NAME="Modelya_${VERSION}_${PORTABLE_NAME}.zip"
DOWNLOAD_URL="https://github.com/${REPO}/releases/download/${TAG}/${ARCHIVE_NAME}"

TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/modelya-install.XXXXXX")"
cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT INT TERM

echo "Téléchargement de Modelya v${VERSION} (${ARCH_LABEL})..."
curl -fL --progress-bar "$DOWNLOAD_URL" -o "${TMP_DIR}/${ARCHIVE_NAME}"

echo "Extraction de ${APP_NAME}..."
mkdir -p "${TMP_DIR}/extract"
ditto -xk "${TMP_DIR}/${ARCHIVE_NAME}" "${TMP_DIR}/extract"

EXTRACTED_APP="${TMP_DIR}/extract/${APP_NAME}"
if [ ! -d "$EXTRACTED_APP" ]; then
  echo "Erreur : ${APP_NAME} introuvable dans l'archive téléchargée." >&2
  exit 1
fi

# Supprime tout attribut de quarantaine éventuel
xattr -cr "$EXTRACTED_APP" 2>/dev/null || true

# Vérifie que la signature du bundle est propre (et répare si c'est une ancienne release linker-signed)
if ! codesign --verify --deep --strict "$EXTRACTED_APP" >/dev/null 2>&1; then
  echo "Application d'une signature ad-hoc locale propre..."
  codesign --force --deep --sign - "$EXTRACTED_APP" >/dev/null 2>&1
fi

if [ -n "${MODELYA_INSTALL_DIR:-}" ]; then
  INSTALL_DIR="$MODELYA_INSTALL_DIR"
  mkdir -p "$INSTALL_DIR"
elif [ -w "/Applications" ]; then
  INSTALL_DIR="/Applications"
else
  INSTALL_DIR="${HOME}/Applications"
  mkdir -p "$INSTALL_DIR"
fi

DEST_APP="${INSTALL_DIR}/${APP_NAME}"

echo "Installation dans ${DEST_APP}..."
rm -rf "$DEST_APP"
mv "$EXTRACTED_APP" "$DEST_APP"
xattr -cr "$DEST_APP" 2>/dev/null || true

echo ""
echo "Modelya v${VERSION} est installé dans : ${DEST_APP}"
echo "Vous pouvez désormais l'ouvrir normalement depuis Applications, Spotlight ou le Finder."

if [ "${MODELYA_NO_OPEN:-0}" != "1" ]; then
  open "$DEST_APP" 2>/dev/null || true
fi
