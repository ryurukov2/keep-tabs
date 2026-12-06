import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { takeDiscardedPhotos, usedPhotos } from './repo';

/*
 * Photos on notes: insurance policy, receipt, a part's label. Picked or taken photos are
 * copied into the app's own documents folder (so they survive the gallery being cleaned)
 * and the note stores their URIs.
 */

const dir = () => {
  const d = new Directory(Paths.document, 'photos');
  if (!d.exists) d.create();
  return d;
};

/** source: 'camera' | 'library'. Returns the stored photo URIs (empty if cancelled or denied). */
export async function addPhotos(source) {
  const perm =
    source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return [];
  const opts = { mediaTypes: ['images'], quality: 0.7, allowsMultipleSelection: source === 'library', selectionLimit: 10 };
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled) return [];
  const folder = dir();
  return res.assets.map((a, i) => {
    const ext = (a.uri.split('.').pop() || 'jpg').toLowerCase().slice(0, 4);
    const target = new File(folder, `${Date.now()}-${i}.${ext}`);
    new File(a.uri).copy(target);
    return target.uri;
  });
}

/**
 * Deletes the files of photos the user removed (note edited or deleted) that no note uses
 * any more. Never sweeps the whole folder: after a restore, unmentioned photos must survive.
 */
export async function cleanupPhotos() {
  const removed = takeDiscardedPhotos();
  if (!removed.length) return;
  const used = await usedPhotos();
  const own = dir().uri; // only ever touch the app's own copies
  for (const uri of removed) {
    if (used.has(uri) || !uri.startsWith(own)) continue;
    const file = new File(uri);
    if (file.exists) file.delete();
  }
}
