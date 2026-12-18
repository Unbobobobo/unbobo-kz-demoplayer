"""Validate a Windows build and create release archives inside this checkout."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import struct
import sys
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
LICENSE_NAMES = (
    'Go-LICENSE.txt', 'Go-PATENTS.txt', 'Three-LICENSE.txt',
    'Kenney-Impact-Sounds.txt', 'ThirdParty-Go.txt',
)
ROOT_SOURCE_FILES = (
    '.gitignore', '.gitattributes', '.editorconfig', 'README.md', 'README.txt',
    'BUILD.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'THIRD_PARTY_NOTICES.md',
    'build.cmd', 'build.cjs', 'verify.py', 'import-game.cjs',
)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def read_local(relative):
    path = ROOT / relative
    for component in [path, *path.parents]:
        if component == ROOT:
            break
        require(not component.is_symlink(), f'源码中出现符号链接 {relative}')
    require(path.is_file(), f'缺少文件 {relative}')
    return path.read_bytes()


def verify_build(allow_game):
    package = json.loads(read_local('src/package.json'))
    version = package.get('version', '')
    require(re.fullmatch(r'\d+\.\d+', version), '请使用两段式版本号。')
    require(package.get('productName') == 'Unbobo KZ Demoplayer', '产品名称不匹配。')
    binary = read_local('build/UKD.exe')
    require(len(binary) > 1_000_000 and binary[:2] == b'MZ', '请先运行 node build.cjs --public。')
    offset = struct.unpack_from('<I', binary, 60)[0]
    require(offset + 94 < len(binary), 'PE 文件头不完整。')
    require(binary[offset:offset + 4] == b'PE\0\0', 'EXE 缺少 PE 文件头。')
    require(struct.unpack_from('<H', binary, offset + 4)[0] == 0x8664, 'EXE 应为 Windows x64。')
    require(struct.unpack_from('<H', binary, offset + 24)[0] == 0x20B, 'EXE 应使用 PE32+。')
    require(struct.unpack_from('<H', binary, offset + 92)[0] == 2, 'EXE 应为 GUI 程序。')
    require(b'github.com/wailsapp/go-webview2' in binary, 'EXE 缺少 WebView2 组件。')
    require(b'UKD-Desktop.exe' not in binary, '检测到旧版启动器。')
    raw_manifest = read_local('build/embedded.json')
    manifest = json.loads(raw_manifest)
    require(raw_manifest in binary, '嵌入资源清单与 EXE 不一致，请重新构建。')
    require(manifest.get('version') == version, '版本已变化，请重新构建。')
    require(manifest.get('productName') == package['productName'], '资源清单的产品名称不匹配。')
    files = manifest.get('files')
    require(isinstance(files, dict) and 'web/index.html' in files, '嵌入资源清单缺失。')
    game_files = [name for name in files if name.startswith('game/')]
    require(allow_game or not game_files, '构建内含个人游戏资源。公开发布请运行 node build.cjs --public。')
    for name, digest in files.items():
        parts = PurePosixPath(name).parts
        require(len(parts) >= 2 and parts[0] in ('web', 'game'), f'资源路径无效 {name}')
        require(not name.startswith('/') and '\\' not in name and all(part not in ('.', '..') for part in parts), f'资源路径无效 {name}')
        local = Path('src' if parts[0] == 'web' else 'game').joinpath(*parts[1:])
        require(sha256(read_local(local)) == digest, f'源码或素材已变化，请重新构建 {name}')
    require(read_local('build/README.txt') == read_local('README.txt'), '使用说明已变化，请重新构建。')
    if (ROOT / 'LICENSE').exists():
        require(read_local('build/LICENSE') == read_local('LICENSE'), '许可证已变化，请重新构建。')
    return version, binary, len(game_files)


def source_files():
    selected = {Path(name) for name in ROOT_SOURCE_FILES}
    if (ROOT / 'LICENSE').exists():
        selected.add(Path('LICENSE'))
    rules = {
        'src': {'.js', '.css', '.html', '.svg', '.png', '.json'},
        'desktop': {'.go', '.mod', '.sum', '.cjs'},
        'qa': {'.cjs'},
        'licenses': {'.txt'},
    }
    for folder, suffixes in rules.items():
        for path in (ROOT / folder).iterdir():
            if path.is_file() and not path.name.startswith('.') and path.suffix in suffixes:
                if folder == 'src' and path.suffix == '.json' and path.name != 'package.json':
                    continue
                selected.add(path.relative_to(ROOT))
    for folder, suffixes in [('.github', {'.yml', '.yaml', '.md'}), ('docs', {'.md', '.png'})]:
        for path in (ROOT / folder).rglob('*'):
            if path.is_file() and path.suffix in suffixes:
                selected.add(path.relative_to(ROOT))
    return {path.as_posix(): read_local(path) for path in sorted(selected)}


def write_zip(destination, prefix, files):
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=destination.parent, prefix='.ukd-', suffix='.zip', delete=False) as stream:
            temporary = Path(stream.name)
        with ZipFile(temporary, 'w', compression=ZIP_DEFLATED, compresslevel=9) as archive:
            for name, content in sorted(files.items()):
                entry = ZipInfo(prefix + '/' + name, date_time=(2026, 1, 1, 0, 0, 0))
                entry.compress_type = ZIP_DEFLATED
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, content)
        with ZipFile(temporary) as archive:
            require(archive.testzip() is None, 'ZIP 校验失败。')
        os.replace(temporary, destination)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def main():
    # Windows runners can pipe output through a legacy code page.
    # The release messages include Chinese, so emit UTF-8 explicitly.
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(encoding='utf-8')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, help='指定 ZIP 输出目录，默认仓库内 dist/V版本号。')
    parser.add_argument('--allow-game-resources', action='store_true', help='允许为个人用途打包已嵌入的游戏素材。')
    args = parser.parse_args()
    version, binary, game_count = verify_build(args.allow_game_resources)
    require((ROOT / 'LICENSE').is_file(), '请先选择并加入项目 LICENSE。')
    destination = args.output.resolve() if args.output else ROOT / 'dist' / ('V' + version)
    source = source_files()
    release = {'UKD.exe': binary, 'README.txt': read_local('README.txt'),
               'THIRD_PARTY_NOTICES.md': read_local('THIRD_PARTY_NOTICES.md')}
    for name in LICENSE_NAMES:
        release['licenses/' + name] = read_local('build/licenses/' + name)
    if (ROOT / 'LICENSE').exists():
        release['LICENSE'] = read_local('LICENSE')
    destination.mkdir(parents=True, exist_ok=True)
    entries = [(f'UKD-{version}-Windows-x64', release), (f'UKD-{version}-Source', source)]
    checksums = []
    for prefix, files in entries:
        path = destination / (prefix + '.zip')
        write_zip(path, prefix, files)
        checksums.append(f'{sha256(path.read_bytes())}  {path.name}\n')
        print(f'已生成 {path.name} · {path.stat().st_size:,} 字节')
    checksum_file = destination / 'SHA256SUMS.txt'
    checksum_file.write_text(''.join(checksums), encoding='utf-8')
    print(f'输出目录 {destination}')
    print(f'内嵌个人游戏资源 {game_count} 个')


if __name__ == '__main__':
    main()
