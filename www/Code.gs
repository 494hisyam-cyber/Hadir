/**
 * ============================================================================
 * NISZAR / HADIR - PRESENSI QR
 * Google Apps Script Backend:
 *  - Teks & Rekap Absensi -> Google Spreadsheets
 *  - Foto Siswa & Profil  -> Google Drive
 *
 * Cara Pasang:
 * 1. Buka https://script.google.com -> Project Baru
 * 2. Hapus semua kode bawaan, tempel seluruh kode ini
 * 3. Ubah SECRET di bawah agar sama dengan "Kunci Rahasia (Secret)" di aplikasi
 * 4. Klik Deploy > New deployment > Type: Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Salin URL Web App (/exec) lalu tempel ke menu Setup Google Sheets & Drive di APK
 * ============================================================================
 */

var SECRET = 'niszar-rahasia-2026';
var SPREADSHEET_NAME = 'Hadir NISZAR - Database Presensi';
var DRIVE_ROOT_FOLDER_NAME = 'Hadir - Foto NISZAR';

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function isAuthorized_(secret) {
  return String(secret || '').trim() === String(SECRET).trim();
}

function getSpreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var savedId = props.getProperty('SPREADSHEET_ID');
  if (savedId) {
    try {
      return SpreadsheetApp.openById(savedId);
    } catch (e) {}
  }
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    props.setProperty('SPREADSHEET_ID', active.getId());
    return active;
  }
  var created = SpreadsheetApp.create(SPREADSHEET_NAME);
  props.setProperty('SPREADSHEET_ID', created.getId());
  return created;
}

function getOrCreateSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0 && headers && headers.length) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getOrCreateSubfolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parent.createFolder(name);
}

function getDriveFolders_(requestedFolderId) {
  var props = PropertiesService.getScriptProperties();
  var rootFolder = null;
  var reqId = String(requestedFolderId || '').trim();

  if (reqId) {
    try {
      rootFolder = DriveApp.getFolderById(reqId);
      props.setProperty('DRIVE_FOLDER_ID', rootFolder.getId());
    } catch (e) {
      rootFolder = null;
    }
  }

  if (!rootFolder) {
    var savedFolderId = props.getProperty('DRIVE_FOLDER_ID');
    if (savedFolderId) {
      try {
        rootFolder = DriveApp.getFolderById(savedFolderId);
      } catch (e) {
        rootFolder = null;
      }
    }
  }

  if (!rootFolder) {
    var existing = DriveApp.getFoldersByName(DRIVE_ROOT_FOLDER_NAME);
    rootFolder = existing.hasNext()
      ? existing.next()
      : DriveApp.createFolder(DRIVE_ROOT_FOLDER_NAME);
    props.setProperty('DRIVE_FOLDER_ID', rootFolder.getId());
  }

  return {
    root: rootFolder,
    siswa: getOrCreateSubfolder_(rootFolder, 'Foto Siswa'),
    profil: getOrCreateSubfolder_(rootFolder, 'Foto Profil')
  };
}

function sheetToObjects_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var empty = true;
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      var key = String(headers[c] || '').trim();
      if (!key) continue;
      var val = row[c];
      if (val !== '' && val !== null && val !== undefined) empty = false;
      obj[key] = val;
    }
    if (!empty) rows.push(obj);
  }
  return rows;
}

function writeObjectsToSheet_(ss, name, headers, rows) {
  var sheet = getOrCreateSheet_(ss, name, headers);
  sheet.clearContents();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  sheet.setFrozenRows(1);
  if (!rows || rows.length === 0) return;

  var matrix = rows.map(function(item) {
    return headers.map(function(h) {
      var v = item[h];
      if (v === undefined || v === null) return '';
      if (Array.isArray(v) || typeof v === 'object') return JSON.stringify(v);
      return v;
    });
  });
  sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
}

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    if (!isAuthorized_(params.secret)) {
      return jsonOut_({ status: 'error', message: 'Secret tidak cocok' });
    }

    var action = String(params.action || 'pull');
    var ss = getSpreadsheet_();
    var folders = getDriveFolders_(params.driveFolderId);

    if (action === 'ping') {
      return jsonOut_({
        status: 'ok',
        message: 'Terhubung ke Google Sheets & Google Drive!',
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        driveFolderId: folders.root.getId(),
        driveFolderName: folders.root.getName(),
        driveFolderUrl: folders.root.getUrl()
      });
    }

    if (action === 'getFoto') {
      var fileId = String(params.fileId || '').trim();
      if (!fileId) return jsonOut_({ status: 'error', message: 'fileId wajib diisi' });
      var file = DriveApp.getFileById(fileId);
      var blob = file.getBlob();
      var b64 = Utilities.base64Encode(blob.getBytes());
      return jsonOut_({
        status: 'ok',
        fileId: fileId,
        dataUrl: 'data:' + blob.getContentType() + ';base64,' + b64
      });
    }

    var siswaRows = sheetToObjects_(ss.getSheetByName('Siswa')).map(function(s) {
      s.id = Number(s.id);
      return s;
    });
    var alumniRows = sheetToObjects_(ss.getSheetByName('Alumni')).map(function(a) {
      a.id = Number(a.id);
      if (a.tahunLulus) a.tahunLulus = Number(a.tahunLulus);
      return a;
    });
    var kelasRows = sheetToObjects_(ss.getSheetByName('Kelas')).map(function(k) {
      return String(k.nama || '').trim();
    }).filter(Boolean);

    var kegiatanRows = sheetToObjects_(ss.getSheetByName('Kegiatan')).map(function(k) {
      k.id = Number(k.id);
      k.toleransi = Number(k.toleransi) || 0;
      k.aktif = (k.aktif === true || String(k.aktif).toUpperCase() === 'TRUE');
      return k;
    });

    var guruRows = sheetToObjects_(ss.getSheetByName('Guru')).map(function(g) {
      g.id = Number(g.id);
      g.aktif = (g.aktif === true || String(g.aktif).toUpperCase() === 'TRUE');
      try {
        g.kelas = g.kelas ? JSON.parse(String(g.kelas)) : [];
      } catch (err) {
        g.kelas = g.kelas ? String(g.kelas).split(',').map(function(x) { return x.trim(); }).filter(Boolean) : [];
      }
      return g;
    });

    var absensiRows = sheetToObjects_(ss.getSheetByName('Absensi')).map(function(a) {
      a.id = Number(a.id);
      a.siswaId = Number(a.siswaId);
      a.inputManual = (a.inputManual === true || String(a.inputManual).toUpperCase() === 'TRUE');
      return a;
    });

    var profilMap = {};
    sheetToObjects_(ss.getSheetByName('Profil')).forEach(function(p) {
      if (p.key) profilMap[String(p.key)] = p.value;
    });

    var waliKelas = {};
    var jadwalSholat = [];
    try { if (profilMap.waliKelas) waliKelas = JSON.parse(String(profilMap.waliKelas)); } catch (err) {}
    try { if (profilMap.jadwalSholat) jadwalSholat = JSON.parse(String(profilMap.jadwalSholat)); } catch (err) {}

    return jsonOut_({
      status: 'ok',
      siswa: siswaRows,
      alumni: alumniRows,
      kelas: kelasRows,
      kegiatan: kegiatanRows,
      guru: guruRows,
      absensi: absensiRows,
      profil: {
        nama: profilMap.nama || 'Administrator',
        sekolah: profilMap.sekolah || 'SMP Islam NISZAR',
        updatedAt: Number(profilMap.updatedAt) || 0,
        fotoDriveId: profilMap.fotoDriveId || '',
        fotoUrl: profilMap.fotoUrl || ''
      },
      settings: {
        tahunAjaranAktif: profilMap.tahunAjaranAktif || '2025/2026',
        waliKelas: waliKelas,
        jadwalSholat: jadwalSholat,
        driveFolderId: folders.root.getId()
      },
      spreadsheetUrl: ss.getUrl(),
      driveFolderId: folders.root.getId(),
      driveFolderUrl: folders.root.getUrl()
    });
  } catch (err) {
    return jsonOut_({ status: 'error', message: err && err.message ? err.message : String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.tryLock(15000);
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var data = JSON.parse(raw);

    if (!isAuthorized_(data.secret)) {
      return jsonOut_({ status: 'error', message: 'Secret tidak cocok' });
    }

    var action = String(data.action || '');
    var ss = getSpreadsheet_();
    var folders = getDriveFolders_(data.driveFolderId);

    if (action === 'uploadFoto') {
      var b64 = String(data.base64Data || '').replace(/^data:[^;]+;base64,/, '');
      if (!b64) {
        return jsonOut_({ status: 'error', message: 'Data foto kosong' });
      }
      var mimeType = String(data.mimeType || 'image/jpeg');
      var namaFile = String(data.namaFile || ('foto_' + Date.now() + '.jpg'));
      var bytes = Utilities.base64Decode(b64);
      var blob = Utilities.newBlob(bytes, mimeType, namaFile);
      var targetFolder = (data.tipe === 'profil') ? folders.profil : folders.siswa;

      var newFile = targetFolder.createFile(blob);
      newFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

      var oldFileId = String(data.oldFileId || '').trim();
      if (oldFileId && oldFileId !== newFile.getId()) {
        try {
          DriveApp.getFileById(oldFileId).setTrashed(true);
        } catch (errTrash) {}
      }

      var fileId = newFile.getId();
      return jsonOut_({
        status: 'ok',
        fileId: fileId,
        fotoUrl: 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w400',
        driveLink: 'https://drive.google.com/file/d/' + fileId + '/view',
        driveFolderId: folders.root.getId()
      });
    }

    if (action === 'deleteFoto') {
      var delId = String(data.fileId || '').trim();
      if (delId) {
        try {
          DriveApp.getFileById(delId).setTrashed(true);
        } catch (errDel) {}
      }
      return jsonOut_({ status: 'ok' });
    }

    if (action === 'syncMaster') {
      var siswaClean = (data.siswa || []).map(function(s) {
        return {
          id: s.id,
          nama: s.nama || '',
          nis: s.nis || '',
          kelas: s.kelas || '',
          gender: s.gender || '',
          inisial: s.inisial || '',
          tahunAjaran: s.tahunAjaran || '',
          fotoDriveId: s.fotoDriveId || '',
          fotoUrl: s.fotoUrl || ''
        };
      });
      writeObjectsToSheet_(
        ss,
        'Siswa',
        ['id', 'nama', 'nis', 'kelas', 'gender', 'inisial', 'tahunAjaran', 'fotoDriveId', 'fotoUrl'],
        siswaClean
      );

      var alumniClean = (data.alumni || []).map(function(a) {
        return {
          id: a.id,
          nama: a.nama || '',
          nis: a.nis || '',
          kelas: a.kelas || '',
          gender: a.gender || '',
          inisial: a.inisial || '',
          tahunLulus: a.tahunLulus || '',
          tanggalLulus: a.tanggalLulus || '',
          fotoDriveId: a.fotoDriveId || '',
          fotoUrl: a.fotoUrl || ''
        };
      });
      writeObjectsToSheet_(
        ss,
        'Alumni',
        ['id', 'nama', 'nis', 'kelas', 'gender', 'inisial', 'tahunLulus', 'tanggalLulus', 'fotoDriveId', 'fotoUrl'],
        alumniClean
      );

      var kelasClean = (data.kelas || []).map(function(k) {
        return { nama: String(k) };
      });
      writeObjectsToSheet_(ss, 'Kelas', ['nama'], kelasClean);

      writeObjectsToSheet_(
        ss,
        'Kegiatan',
        ['id', 'nama', 'mulai', 'selesai', 'toleransi', 'aktif'],
        data.kegiatan || []
      );

      writeObjectsToSheet_(
        ss,
        'Guru',
        ['id', 'nama', 'user', 'pass', 'jabatan', 'aktif', 'kelas', 'lastLogin'],
        data.guru || []
      );

      var pf = data.profil || {};
      var st = data.settings || {};
      var profilRows = [
        { key: 'nama', value: pf.nama || 'Administrator' },
        { key: 'sekolah', value: pf.sekolah || 'SMP Islam NISZAR' },
        { key: 'updatedAt', value: Number(pf.updatedAt) || 0 },
        { key: 'fotoDriveId', value: pf.fotoDriveId || '' },
        { key: 'fotoUrl', value: pf.fotoUrl || '' },
        { key: 'tahunAjaranAktif', value: st.tahunAjaranAktif || '2025/2026' },
        { key: 'waliKelas', value: JSON.stringify(st.waliKelas || {}) },
        { key: 'jadwalSholat', value: JSON.stringify(st.jadwalSholat || []) },
        { key: 'driveFolderId', value: folders.root.getId() }
      ];
      writeObjectsToSheet_(ss, 'Profil', ['key', 'value'], profilRows);

      return jsonOut_({
        status: 'ok',
        message: 'Data teks master berhasil disimpan ke Google Sheets',
        spreadsheetUrl: ss.getUrl(),
        driveFolderId: folders.root.getId()
      });
    }

    if (action === 'syncAbsensi') {
      var headers = ['id', 'siswaId', 'nama', 'nis', 'kegiatan', 'mode', 'status', 'jam', 'tanggal', 'timestamp', 'inputManual'];
      var sheet = getOrCreateSheet_(ss, 'Absensi', headers);
      var existing = sheetToObjects_(sheet);
      var byKey = {};
      var ordered = [];

      existing.forEach(function(row) {
        var key = String(row.siswaId) + '|' + String(row.kegiatan) + '|' + String(row.tanggal) + '|' + String(row.mode);
        byKey[key] = ordered.length;
        ordered.push(row);
      });

      var incoming = data.absensi || [];
      incoming.forEach(function(item) {
        var key = String(item.siswaId) + '|' + String(item.kegiatan) + '|' + String(item.tanggal) + '|' + String(item.mode);
        var clean = {
          id: item.id,
          siswaId: item.siswaId,
          nama: item.nama || '',
          nis: item.nis || '',
          kegiatan: item.kegiatan || '',
          mode: item.mode || 'masuk',
          status: item.status || 'hadir',
          jam: item.jam || '',
          tanggal: item.tanggal || '',
          timestamp: item.timestamp || '',
          inputManual: Boolean(item.inputManual)
        };
        if (Object.prototype.hasOwnProperty.call(byKey, key)) {
          ordered[byKey[key]] = clean;
        } else {
          byKey[key] = ordered.length;
          ordered.push(clean);
        }
      });

      writeObjectsToSheet_(ss, 'Absensi', headers, ordered);
      return jsonOut_({
        status: 'ok',
        savedCount: incoming.length,
        totalRows: ordered.length
      });
    }

    return jsonOut_({ status: 'error', message: 'Action tidak dikenal: ' + action });
  } catch (err) {
    return jsonOut_({ status: 'error', message: err && err.message ? err.message : String(err) });
  } finally {
    try { lock.releaseLock(); } catch (eLock) {}
  }
}
