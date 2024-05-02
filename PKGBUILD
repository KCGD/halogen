pkgname=halogen
pkgver=1
pkgrel=1
pkgdesc="Halogen web server"
arch=('x86_64' 'arm64' 'aarch64')
license=('GPLv2')
depends=('socat' 'nano')
options=(!strip)
makedepends=('curl' 'unzip' 'tar' 'gcc' 'python')

build() {
    cd ..
	./setup.sh --build --clean
}

package() {
    cd ..
    mkdir -pv "$pkgdir/usr/local/bin/"
	cp -v ./Build/halogen_linux-x64 "$pkgdir/usr/local/bin/halogen"
}