import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { formatIndianDate, PAYMENT_METHOD_LABELS } from './formatters.ts';

export interface ReceiptPayload {
  receiptNumber: string;
  collectionDate: string;
  customerName: string;
  customerPhone: string;
  customerAddress?: string;
  loanNumber: string;
  amount: number;
  principalComponent: number;
  interestComponent: number;
  penaltyAmount?: number;
  paymentMethod: string;
  upiRef?: string | null;
  loanRemaining: number;
  staffName?: string;
  businessName?: string;
  businessAddress?: string;
  businessPhone?: string;
  gstNumber?: string;
}

function pdfCurrency(val: number): string {
  return `Rs. ${Math.round(val).toLocaleString('en-IN')}`;
}

export function generateCollectionReceiptPDF(data: ReceiptPayload) {
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(11, 18, 32);
  doc.rect(0, 0, pageWidth, 32, 'F');

  doc.setTextColor(248, 250, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(data.businessName || 'DhanFlow Finance Pvt. Ltd.', 12, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    data.businessAddress || '42 Anna Salai, Teynampet, Chennai 600018',
    12,
    19
  );
  doc.text(
    `Phone: ${data.businessPhone || '+91 98401 55210'}  |  GSTIN: ${data.gstNumber || '33AAACD1234F1Z5'}`,
    12,
    24.5
  );

  // Title & Receipt Meta
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('OFFICIAL PAYMENT RECEIPT', 12, 43);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Receipt No: ${data.receiptNumber}`, 12, 50);
  doc.text(`Date: ${formatIndianDate(data.collectionDate)}`, pageWidth - 12, 50, {
    align: 'right',
  });

  doc.setDrawColor(226, 232, 240);
  doc.line(12, 54, pageWidth - 12, 54);

  // Customer & Loan Section
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('Borrower Details', 12, 62);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Name: ${data.customerName}`, 12, 68);
  doc.text(`Phone: ${data.customerPhone || '—'}`, 12, 73.5);
  doc.text(`Loan Account: ${data.loanNumber}`, pageWidth - 12, 68, {
    align: 'right',
  });
  doc.text(
    `Mode: ${PAYMENT_METHOD_LABELS[data.paymentMethod] || data.paymentMethod}`,
    pageWidth - 12,
    73.5,
    { align: 'right' }
  );
  if (data.upiRef) {
    doc.text(`UTR / Ref: ${data.upiRef}`, pageWidth - 12, 79, {
      align: 'right',
    });
  }

  // Breakdown box
  doc.setFillColor(248, 250, 252);
  doc.rect(12, 86, pageWidth - 24, 46, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(12, 86, pageWidth - 24, 46, 'S');

  const rows: Array<[string, string]> = [
    ['Principal Adjusted', pdfCurrency(data.principalComponent)],
    ['Interest Component', pdfCurrency(data.interestComponent)],
    ['Late Fee / Penalty', pdfCurrency(data.penaltyAmount || 0)],
  ];

  let y = 95;
  doc.setFontSize(9.5);
  for (const [label, val] of rows) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(label, 16, y);
    doc.setTextColor(15, 23, 42);
    doc.text(val, pageWidth - 16, y, { align: 'right' });
    y += 8;
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(16, 115, pageWidth - 16, 115);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(22, 163, 74);
  doc.text('Total Amount Received', 16, 124);
  doc.text(
    pdfCurrency(data.amount + (data.penaltyAmount || 0)),
    pageWidth - 16,
    124,
    { align: 'right' }
  );

  // Remaining balance
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Remaining Loan Balance: ${pdfCurrency(data.loanRemaining)}`,
    12,
    144
  );
  doc.text(
    `Collected By: ${data.staffName || 'Authorized System'}`,
    12,
    150
  );

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'This is a computer-generated receipt and does not require a physical signature.',
    pageWidth / 2,
    190,
    { align: 'center' }
  );

  doc.save(`${data.receiptNumber}.pdf`);
}

export function exportRowsToExcel(
  filename: string,
  sheetName: string,
  rows: Array<Record<string, string | number | boolean | null | undefined>>
) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}
