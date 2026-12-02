import { describe, expect, it } from 'vitest'
import {
  childFolders,
  decodePlace,
  encodePlace,
  folderNameError,
  folderPath,
  languageLabel,
  placeLabel,
  placeOptions,
  placeToApi,
  SHARED,
  usableIn,
  visibleLanguages,
} from './mediaPlaces'

const lang = (code, name, extra = {}) => ({
  code,
  name,
  nativeName: name,
  isActive: true,
  isDefault: code === 'en',
  fileCount: 0,
  rootFileCount: 0,
  folderCount: 0,
  ...extra,
})
const folder = (id, name, languageCode, parentId = null) => ({
  id,
  name,
  languageCode,
  parentId,
  fileCount: 0,
  folderCount: 0,
  createdAt: '',
  updatedAt: '',
})

const tree = {
  languages: [
    lang('en', 'English'),
    lang('es', 'Spanish'),
    lang('fr', 'French', { isActive: false }),
    lang('de', 'German', { isActive: false, fileCount: 2 }),
  ],
  shared: { fileCount: 1, rootFileCount: 1, folderCount: 1 },
  folders: [
    folder('m1', 'Module 1', 'es', 'p'),
    folder('p', 'Putting course', 'es'),
    folder('d', 'drills', 'es'),
    folder('l', 'Logos', null),
  ],
}

describe('places', () => {
  it('encodes and decodes', () => {
    expect(encodePlace({ language: 'es', folderId: null })).toBe('es')
    expect(encodePlace({ language: 'es', folderId: 'p' })).toBe('es/p')
    expect(decodePlace('es/p')).toEqual({ language: 'es', folderId: 'p' })
    expect(decodePlace('shared')).toEqual({ language: SHARED, folderId: null })
    expect(decodePlace('')).toBeNull()
  })

  it('maps Shared to a null language for the API', () => {
    expect(placeToApi({ language: SHARED, folderId: 'l' })).toEqual({
      languageCode: null,
      folderId: 'l',
    })
    expect(placeToApi({ language: 'es', folderId: null })).toEqual({
      languageCode: 'es',
      folderId: null,
    })
  })

  it('hides inactive languages without files', () => {
    expect(visibleLanguages(tree).map((l) => l.code)).toEqual(['en', 'es', 'de'])
    expect(languageLabel(tree, SHARED)).toBe('Shared')
    expect(languageLabel(tree, 'es')).toBe('Spanish')
  })

  it('lists folders A–Z and builds paths', () => {
    expect(childFolders(tree.folders, 'es', null).map((f) => f.name)).toEqual([
      'drills',
      'Putting course',
    ])
    expect(childFolders(tree.folders, SHARED, null).map((f) => f.id)).toEqual(['l'])
    expect(folderPath(tree.folders, 'm1').map((f) => f.id)).toEqual(['p', 'm1'])
    expect(folderPath(tree.folders, 'gone')).toEqual([])
    expect(placeLabel(tree, { language: 'es', folderId: 'm1' })).toBe(
      'Spanish › Putting course › Module 1',
    )
  })

  it('flattens places for selects, optionally limited to languages', () => {
    expect(placeOptions(tree).map((o) => [o.value, o.depth])).toEqual([
      ['en', 0],
      ['es', 0],
      ['es/d', 1],
      ['es/p', 1],
      ['es/m1', 2],
      ['de', 0],
      [SHARED, 0],
      ['shared/l', 1],
    ])
    expect(placeOptions(tree, { languages: ['es', SHARED] }).map((o) => o.label)).toEqual([
      'Spanish',
      'Spanish › drills',
      'Spanish › Putting course',
      'Spanish › Putting course › Module 1',
      'Shared',
      'Shared › Logos',
    ])
  })

  it('checks language use and folder names', () => {
    expect(usableIn(null, 'es')).toBe(true)
    expect(usableIn('es', 'es')).toBe(true)
    expect(usableIn('en', 'es')).toBe(false)
    expect(folderNameError('  ')).toBe('Enter a folder name')
    expect(folderNameError('a/b')).not.toBe('')
    expect(folderNameError('Module 1')).toBe('')
  })
})
