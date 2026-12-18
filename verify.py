"""Validate and package a public historical UKD Electron/Go Windows build."""
from __future__ import annotations

import argparse
from io import BytesIO
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import struct
import sys
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
ELECTRON_CACHE_NAME = 'electron-v45.7.0-win32-x64.zip'
ELECTRON_CACHE_SHA256 = '911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82'
REQUIRED_LICENSES = (
    'Electron-LICENSE.txt', 'LICENSES.chromium.html',
    'Go-LICENSE.txt', 'Go-PATENTS.txt', 'Three-LICENSE.txt',
)
ROOT_REQUIRED = (
    'README.md', 'README.txt', 'BUILD.md', 'LICENSE',
    'THIRD_PARTY_NOTICES.md', 'build.cmd', 'build.cjs', 'verify.py',
)
ROOT_OPTIONAL = (
    '.gitignore', '.gitattributes', '.editorconfig', 'CHANGELOG.md',
    'CONTRIBUTING.md', 'import-game.cjs',
)
APP_SUFFIXES = {'.js', '.cjs', '.css', '.html', '.svg', '.png', '.json'}
PROJECT_LICENSE_ENTRIES = {
    'licenses/UKD-GPL-3.0.txt': 'LICENSE',
    'licenses/UKD-THIRD-PARTY.txt': 'THIRD_PARTY_NOTICES.md',
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def stream_sha256(stream):
    result = hashlib.sha256()
    for chunk in iter(lambda: stream.read(1024 * 1024), b''):
        result.update(chunk)
    return result.hexdigest()


def relative_name(value):
    name = value.as_posix() if isinstance(value, Path) else str(value)
    path = PurePosixPath(name)
    require(name and not path.is_absolute() and '\\' not in name,
            f'无效的相对文件路径 {name}')
    require(path.as_posix() == name and all(part not in ('.', '..') for part in path.parts),
            f'无效的相对文件路径 {name}')
    require(not any(':' in part or '\x00' in part for part in path.parts),
            f'无效的相对文件路径 {name}')
    return name


def read_local(relative):
    name = relative_name(relative)
    path = ROOT.joinpath(*PurePosixPath(name).parts)
    for component in [path, *path.parents]:
        if component == ROOT:
            break
        require(not component.is_symlink(), f'源码中出现符号链接 {name}')
    require(path.is_file(), f'缺少文件 {name}')
    return path.read_bytes()


def unique_json_object(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, f'资源清单出现重复路径 {key}')
        result[key] = value
    return result


def app_files():
    result = {}
    for path in sorted((ROOT / 'src').iterdir()):
        if path.name.startswith('.'):
            continue
        require(path.is_file() and not path.is_symlink(),
                f'src 只应包含普通应用文件 {path.name}')
        require(re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]*', path.name)
                and path.suffix in APP_SUFFIXES,
                f'src 出现不支持的文件 {path.name}')
        require(path.suffix != '.json' or path.name == 'package.json',
                f'src 出现非项目配置 JSON {path.name}')
        result[path.name] = read_local('src/' + path.name)
    for name in ('package.json', 'main.cjs', 'preload.cjs', 'index.html'):
        require(name in result, f'缺少初版应用入口 {name}')
    return result


def license_files():
    result = {}
    folder = ROOT / 'licenses'
    require(folder.is_dir() and not folder.is_symlink(), '缺少 licenses 文件夹。')
    for path in sorted(folder.rglob('*')):
        require(not path.is_symlink(), f'许可证目录出现符号链接 {path.name}')
        if path.is_dir():
            continue
        require(path.is_file(), f'许可证不是普通文件 {path.name}')
        require(path.suffix.lower() in ('.txt', '.html', '.md')
                or path.name.upper() in ('LICENSE', 'NOTICE', 'COPYING', 'PATENTS'),
                f'许可证目录出现非许可文件 {path.name}')
        name = path.relative_to(ROOT).as_posix()
        result[name] = read_local(name)
    for name in REQUIRED_LICENSES:
        require('licenses/' + name in result, f'缺少第三方许可 {name}')
    return result


def verify_pe(binary, version, product_name):
    require(len(binary) > 1_000_000 and binary[:2] == b'MZ',
            '请先运行 node build.cjs 构建历史版 Windows 程序。')
    offset = struct.unpack_from('<I', binary, 60)[0]
    require(offset + 94 < len(binary), 'PE 文件头不完整。')
    require(binary[offset:offset + 4] == b'PE\0\0', 'EXE 缺少 PE 文件头。')
    require(struct.unpack_from('<H', binary, offset + 4)[0] == 0x8664,
            'EXE 应为 Windows x64。')
    require(struct.unpack_from('<H', binary, offset + 24)[0] == 0x20B,
            'EXE 应使用 PE32+。')
    require(struct.unpack_from('<H', binary, offset + 92)[0] == 2,
            'EXE 应为 GUI 程序。')
    require((product_name + ' V' + version).encode('utf-8') in binary,
            'EXE 中的产品版本与 package.json 不一致，请重新构建。')


def verify_runtime(binary, apps):
    runtime = read_local('launcher/runtime.zip')
    raw_manifest = read_local('launcher/manifest.json')
    require(runtime in binary, '运行库 ZIP 与 EXE 不一致，请重新构建。')
    require(raw_manifest in binary, '资源清单与 EXE 不一致，请重新构建。')
    manifest = json.loads(raw_manifest, object_pairs_hook=unique_json_object)
    require(isinstance(manifest, dict) and manifest, '运行库资源清单为空或格式无效。')
    for name, digest in manifest.items():
        relative_name(name)
        require(isinstance(digest, str) and re.fullmatch(r'[0-9a-f]{64}', digest),
                f'无效的资源校验值 {name}')
        require(not name.lower().startswith('resources/game/'),
                '公开包内含个人游戏素材，请移除内嵌 game 资源后重新构建。')
    expected_apps = {'resources/app/' + name: sha256(data) for name, data in apps.items()}
    actual_apps = {name: digest for name, digest in manifest.items()
                   if name.startswith('resources/app/')}
    require(actual_apps == expected_apps,
            '内嵌应用与当前 src 文件不一致，请重新构建。')
    for name, local in PROJECT_LICENSE_ENTRIES.items():
        require(manifest.get(name) == sha256(read_local(local)),
                f'运行库未包含当前版本的项目许可说明 {name}')
    with ZipFile(BytesIO(runtime)) as archive:
        files = {}
        casefold_names = set()
        total_size = 0
        require(len(archive.infolist()) <= 4096, '运行库 ZIP 的条目数量异常。')
        for entry in archive.infolist():
            name = entry.filename.rstrip('/') if entry.is_dir() else entry.filename
            relative_name(name)
            require(not stat.S_ISLNK(entry.external_attr >> 16),
                    f'运行库 ZIP 出现符号链接 {entry.filename}')
            if entry.is_dir():
                continue
            require(entry.filename.casefold() not in casefold_names,
                    f'运行库 ZIP 出现重复文件 {entry.filename}')
            casefold_names.add(entry.filename.casefold())
            require(not entry.filename.lower().startswith('resources/game/'),
                    '公开运行库 ZIP 内含个人游戏素材。')
            require(not (entry.flag_bits & 1), '运行库 ZIP 不应包含加密条目。')
            total_size += entry.file_size
            require(total_size <= 2 * 1024 * 1024 * 1024,
                    '运行库 ZIP 的解压总量异常。')
            files[entry.filename] = entry
        require(set(files) == set(manifest), '运行库 ZIP 与清单文件列表不一致。')
        for name, entry in files.items():
            with archive.open(entry) as stream:
                require(stream_sha256(stream) == manifest[name],
                        f'运行库文件校验失败 {name}')
        require('UKD-Desktop.exe' in files, '运行库缺少 Electron 桌面入口。')
        for name, local in PROJECT_LICENSE_ENTRIES.items():
            require(archive.read(name) == read_local(local),
                    f'运行库内嵌许可说明与源码不一致 {name}')
    return len(manifest), sha256(runtime)


def verify_cache(explicit_path):
    path = explicit_path if explicit_path else ROOT / 'distcache' / ELECTRON_CACHE_NAME
    if explicit_path is None and not path.exists():
        return False
    require(path.is_file(), f'运行库缓存不存在 {path}')
    with path.open('rb') as stream:
        require(stream_sha256(stream) == ELECTRON_CACHE_SHA256,
                f'Electron 缓存校验失败 {path.name}')
    return True


def verify_build(cache):
    apps = app_files()
    package = json.loads(apps['package.json'])
    version = package.get('version', '')
    require(isinstance(version, str) and re.fullmatch(r'\d+\.\d+', version),
            '历史公开版请使用两段式版本号，例如 0.1。')
    require(package.get('productName') == 'Unbobo KZ Demoplayer', '产品名称不匹配。')
    readme = read_local('README.txt')
    first_line = readme.decode('utf-8-sig').splitlines()[0]
    require(re.fullmatch(r'Unbobo KZ Demoplayer\s+V' + re.escape(version), first_line.strip()),
            'README.txt 首行应为 Unbobo KZ Demoplayer V版本号。')
    require(read_local('build/README.txt') == readme,
            '使用说明已变化，请重新构建。')
    license_text = read_local('LICENSE')
    require(b'GNU GENERAL PUBLIC LICENSE' in license_text and b'29 June 2007' in license_text,
            '项目 LICENSE 应为 GPL v3.0 标准文本。')
    read_local('THIRD_PARTY_NOTICES.md')
    for name in ('LICENSE', 'THIRD_PARTY_NOTICES.md'):
        if (ROOT / 'build' / name).exists():
            require(read_local('build/' + name) == read_local(name),
                    f'{name} 已变化，请重新构建。')
    binary = read_local('build/UKD.exe')
    verify_pe(binary, version, package['productName'])
    count, runtime_digest = verify_runtime(binary, apps)
    cache_checked = verify_cache(cache)
    licenses = license_files()
    for name, data in licenses.items():
        require(read_local('build/' + name) == data,
                f'构建产物中的第三方许可与源码不一致 {name}')
    return version, binary, licenses, count, runtime_digest, cache_checked


def source_files(apps, licenses):
    result = {name: read_local(name) for name in ROOT_REQUIRED}
    for name in ROOT_OPTIONAL:
        if (ROOT / name).exists():
            result[name] = read_local(name)
    for name, data in apps.items():
        result['src/' + name] = data
    result.update(licenses)
    for folder, suffixes in [('qa', {'.cjs'}), ('launcher', {'.go', '.mod', '.sum', '.cjs'})]:
        require((ROOT / folder).is_dir(), f'缺少源码目录 {folder}')
        for path in sorted((ROOT / folder).iterdir()):
            if path.is_file() and not path.name.startswith('.') and path.suffix in suffixes:
                name = path.relative_to(ROOT).as_posix()
                result[name] = read_local(name)
    result['packager/main.go'] = read_local('packager/main.go')
    for folder, suffixes in [('.github', {'.yml', '.yaml', '.md'}),
                             ('docs', {'.md', '.png', '.svg', '.txt'})]:
        if not (ROOT / folder).exists():
            continue
        require(not (ROOT / folder).is_symlink(), f'源码目录出现符号链接 {folder}')
        for path in sorted((ROOT / folder).rglob('*')):
            if path.is_file() and path.suffix in suffixes:
                name = path.relative_to(ROOT).as_posix()
                result[name] = read_local(name)
    return result


def write_zip(destination, prefix, files):
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=destination.parent, prefix='.ukd-', suffix='.zip', delete=False) as stream:
            temporary = Path(stream.name)
        with ZipFile(temporary, 'w', compression=ZIP_DEFLATED, compresslevel=9) as archive:
            for name, content in sorted(files.items()):
                relative_name(name)
                entry = ZipInfo(prefix + '/' + name, date_time=(2026, 1, 1, 0, 0, 0))
                entry.compress_type = ZIP_DEFLATED
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, content)
        with ZipFile(temporary) as archive:
            require(archive.testzip() is None, '发布 ZIP 校验失败。')
        os.replace(temporary, destination)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def write_checksums(path, contents):
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, prefix='.ukd-sums-', suffix='.txt',
                                         delete=False, mode='w', encoding='utf-8', newline='\n') as stream:
            temporary = Path(stream.name)
            stream.write(contents)
        os.replace(temporary, path)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def main():
    # Windows runners may pipe output through a legacy code page.
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(encoding='utf-8')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path,
                        help='指定发布 ZIP 输出目录，默认仓库内 dist/V版本号。')
    parser.add_argument('--runtime-cache', type=Path,
                        help='可选的 Electron 45.7.0 缓存，用固定 SHA-256 校验。')
    args = parser.parse_args()
    version, binary, licenses, count, runtime_digest, cache_checked = verify_build(args.runtime_cache)
    source = source_files(app_files(), licenses)
    release = {'UKD.exe': binary, 'README.txt': read_local('README.txt'),
               'LICENSE': read_local('LICENSE'),
               'THIRD_PARTY_NOTICES.md': read_local('THIRD_PARTY_NOTICES.md')}
    release.update(licenses)
    for name, local in PROJECT_LICENSE_ENTRIES.items():
        release[name] = read_local(local)
    destination = args.output.resolve() if args.output else ROOT / 'dist' / ('V' + version)
    destination.mkdir(parents=True, exist_ok=True)
    checksums = []
    for prefix, files in [(f'UKD-{version}-Windows-x64', release),
                          (f'UKD-{version}-Source', source)]:
        path = destination / (prefix + '.zip')
        write_zip(path, prefix, files)
        with path.open('rb') as stream:
            digest = stream_sha256(stream)
        checksums.append(f'{digest}  {path.name}\n')
        print(f'已生成 {path.name} · {path.stat().st_size:,} 字节')
    write_checksums(destination / 'SHA256SUMS.txt', ''.join(checksums))
    print(f'输出目录 {destination}')
    print(f'运行库已验证 {count} 个文件 · SHA-256 {runtime_digest}')
    print('Electron 缓存固定 SHA-256 校验通过。' if cache_checked
          else '未提供 Electron 下载缓存，已校验 EXE 内嵌运行库与逐文件清单。')
    print('公开包内嵌个人游戏资源 0 个。')


if __name__ == '__main__':
    main()
