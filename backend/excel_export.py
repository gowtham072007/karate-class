from io import BytesIO
from typing import Any, Dict, List
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter


def build_excel_report(
    academy_name: str,
    title: str,
    subtitle: str,
    columns: List[str],
    rows: List[List[Any]],
    summary_items: List[Dict[str, Any]],
) -> BytesIO:
    wb = Workbook()
    ws = wb.active
    ws.title = "Report"
    ws.views.sheetView[0].showGridLines = True

    black_fill = PatternFill(start_color="111113", end_color="111113", fill_type="solid")
    red_fill = PatternFill(start_color="DC2626", end_color="DC2626", fill_type="solid")
    soft_gray_fill = PatternFill(start_color="F4F4F5", end_color="F4F4F5", fill_type="solid")
    alt_row_fill = PatternFill(start_color="FAFAFA", end_color="FAFAFA", fill_type="solid")

    thin_border = Border(
        left=Side(style="thin", color="E4E4E7"),
        right=Side(style="thin", color="E4E4E7"),
        top=Side(style="thin", color="E4E4E7"),
        bottom=Side(style="thin", color="E4E4E7"),
    )

    col_count = max(len(columns), 4)
    last_col_letter = get_column_letter(col_count)

    # Academy Header Banner
    ws.merge_cells(f"A1:{last_col_letter}1")
    ws["A1"] = academy_name.upper()
    ws["A1"].font = Font(name="Calibri", size=15, bold=True, color="FFFFFF")
    ws["A1"].fill = black_fill
    ws["A1"].alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws.row_dimensions[1].height = 30

    # Report Title
    ws.merge_cells(f"A2:{last_col_letter}2")
    ws["A2"] = f"{title}  —  {subtitle}"
    ws["A2"].font = Font(name="Calibri", size=11, bold=True, color="DC2626")
    ws["A2"].fill = soft_gray_fill
    ws["A2"].alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws.row_dimensions[2].height = 22

    # Summary strip
    row_cursor = 4
    if summary_items:
        for idx, item in enumerate(summary_items[:col_count]):
            cell = ws.cell(row=row_cursor, column=idx + 1, value=f"{item['label']}: {item['value']}")
            cell.font = Font(name="Calibri", size=10, bold=True, color="18181B")
            cell.fill = soft_gray_fill
            cell.border = thin_border
            cell.alignment = Alignment(horizontal="center", vertical="center")
        ws.row_dimensions[row_cursor].height = 22
        row_cursor += 2

    # Table Header
    header_row = row_cursor
    for col_idx, col_name in enumerate(columns, start=1):
        cell = ws.cell(row=header_row, column=col_idx, value=col_name)
        cell.font = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
        cell.fill = red_fill
        cell.alignment = Alignment(horizontal="left", vertical="center")
        cell.border = thin_border
    ws.row_dimensions[header_row].height = 24

    # Data Rows
    for r_idx, row_data in enumerate(rows, start=header_row + 1):
        for c_idx, val in enumerate(row_data, start=1):
            cell = ws.cell(row=r_idx, column=c_idx, value=val)
            cell.font = Font(name="Calibri", size=10, color="18181B")
            if (r_idx - header_row) % 2 == 0:
                cell.fill = alt_row_fill
            cell.border = thin_border
            cell.alignment = Alignment(horizontal="left", vertical="center")
        ws.row_dimensions[r_idx].height = 20

    # Auto-fit column widths
    for col_idx in range(1, len(columns) + 1):
        col_letter = get_column_letter(col_idx)
        max_len = len(str(columns[col_idx - 1]))
        for r_idx in range(header_row + 1, header_row + 1 + len(rows)):
            val = ws.cell(row=r_idx, column=col_idx).value
            if val is not None:
                max_len = max(max_len, len(str(val)))
        ws.column_dimensions[col_letter].width = min(max(max_len + 4, 14), 42)

    stream = BytesIO()
    wb.save(stream)
    stream.seek(0)
    return stream
