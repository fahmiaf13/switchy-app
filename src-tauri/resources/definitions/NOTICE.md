# Bundled keyboard definitions

`definitions.tsv.gz` holds 2064 keyboard definitions taken from
https://github.com/the-via/keyboards, commit `9f7d32a0b38325729fea4659f88d59e29a5b3861`.

They are licensed under the GNU General Public License v3.0 (see `LICENSE`
in this folder) and are distributed with Switchy as a separate data file.
This license covers only this folder; Switchy's own code is MIT licensed.

Changes from the original: only the fields Switchy reads are kept (name,
vendorId, productId, matrix, layouts, customKeycodes, menus), and the files
are combined into one gzip-compressed file. The complete original source is
available at the commit above. To rebuild this folder:

    node scripts/build-definitions.mjs --ref 9f7d32a0b38325729fea4659f88d59e29a5b3861
