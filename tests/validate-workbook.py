import zipfile
import xml.etree.ElementTree as ET

with zipfile.ZipFile('test-results/payroll.xlsx') as workbook:
    assert workbook.testzip() is None
    for name in workbook.namelist():
        ET.fromstring(workbook.read(name))
    root = ET.fromstring(workbook.read('xl/workbook.xml'))
    ns = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
    assert len(root.findall('s:sheets/s:sheet', ns)) == 4
    assert b'<f>' not in workbook.read('xl/worksheets/sheet1.xml')
with open('test-results/payroll.pdf', 'rb') as pdf:
    assert pdf.read(5) == b'%PDF-'
print('Native XLSX archive/XML and PDF signatures passed')
with zipfile.ZipFile('test-results/audit.xlsx') as workbook:
    assert workbook.testzip() is None
    for name in workbook.namelist():
        ET.fromstring(workbook.read(name))
    assert any(b'RELATED_PARTY_REVIEW' in workbook.read(name) for name in workbook.namelist())
with open('test-results/audit.pdf', 'rb') as pdf:
    assert pdf.read(5) == b'%PDF-'
print('Unified audit workbook and PDF passed')
