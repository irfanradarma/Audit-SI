// Run with the bundled artifact-tool dependencies on NODE_PATH (or a local junction).
import fs from 'node:fs/promises';
import { Workbook, SpreadsheetFile } from '@oai/artifact-tool';
const data=JSON.parse(await fs.readFile('tmp/cisa-resume/outline.json','utf8'));
const out='docs';await fs.mkdir(out,{recursive:true});
const wb=Workbook.create();
for(const d of data.domains){
 const sheet=wb.worksheets.add(`Domain ${d.id}`),rows=d.chapters.flatMap(c=>c.sections.map(s=>[s.id,`${c.id} ${c.title}`,s.title,''])),end=7+rows.length;
 sheet.showGridLines=false;sheet.tabColor='#A34A25';
 sheet.getRange(`A1:F${end}`).format.font={name:'Helvetica Neue',size:10,color:'#252D29'};
 sheet.getRange(`A1:F${end}`).format.verticalAlignment='center';
 // Stored OOXML width includes the cell padding; 2.8333 displays as Excel 2.00.
 sheet.getRange('A:A').format.columnWidth=2.8333333333;
 for(const [col,width]of [['B',12],['C',38],['D',45],['E',90],['F',2]])sheet.getRange(`${col}:${col}`).format.columnWidth=width;
 sheet.getRange('B2:E2').merge();sheet.getRange('B2').values=[[`Resume CISA — Domain ${d.id}`]];
 sheet.getRange('B2:E2').format.font={name:'Helvetica Neue',size:14,bold:true};sheet.getRange('B2:E2').format.rowHeight=26;
 sheet.getRange('B2:E2').format.borders={bottom:{style:'thin',color:'#252D29'}};
 sheet.getRange('B3').values=[[`Domain ${d.id}`]];sheet.getRange('C3:E3').merge();sheet.getRange('C3').values=[[d.title]];
 sheet.getRange('B5:E5').merge();sheet.getRange('B5').values=[['Isi kolom Resume saja. Maks. 1.000 karakter/subbab. Jangan ubah kode, nama sheet, atau baris header. Sel kosong tidak menghapus draft.']];sheet.getRange('B5:E5').format.wrapText=true;sheet.getRange('B5:E5').format.rowHeight=32;
 sheet.getRange('B6:E6').merge();sheet.getRange('B6').values=[['Manual edisi 27 (2019). Boleh dibantu AI; verifikasi isi dengan manual. Impor sebagai teks; format dan gambar ditambahkan di editor.']];sheet.getRange('B6:E6').format.wrapText=true;sheet.getRange('B6:E6').format.rowHeight=30;
 sheet.getRange('B7:E7').values=[['Kode','Bab','Subbab','Resume']];sheet.getRange('B7:E7').format={fill:'#F2F2F2',font:{name:'Helvetica Neue',size:10,bold:true},horizontalAlignment:'center',rowHeight:25};
 sheet.getRange(`B8:E${end}`).values=rows;sheet.getRange(`B8:E${end}`).format.wrapText=true;sheet.getRange(`B8:E${end}`).format.rowHeight=66;
 sheet.getRange(`B8:B${end}`).setNumberFormat('@');sheet.getRange(`E8:E${end}`).setNumberFormat('@');sheet.getRange(`E8:E${end}`).format.fill='#FFF2CC';
 sheet.getRange(`B7:E${end}`).format.borders={insideHorizontal:{style:'hair',color:'#E3E4DF'},bottom:{style:'thin',color:'#B8BCB7'}};
 sheet.freezePanes.freezeRows(7);sheet.freezePanes.freezeColumns(2);
 const preview=await wb.render({sheetName:sheet.name,range:'B2:E11',scale:1,format:'png'});
 await fs.writeFile(`tmp/cisa-resume/template-domain-${d.id}.png`,new Uint8Array(await preview.arrayBuffer()));
}
console.log((await wb.inspect({kind:'region',sheetId:'Domain 1',range:'B7:E10',maxChars:1500})).ndjson);
await (await SpreadsheetFile.exportXlsx(wb)).save(`${out}/template-resume-cisa-domain-1-3.xlsx`);
console.log('Template exported: 3 domains, 125 editable rows.');
