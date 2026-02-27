import React from 'react';
import { Document, Page, Text, View, StyleSheet, Font } from '@react-pdf/renderer';
import { toClientView, formatProposalDate, getBoothDimensions, formatCurrency } from '../utils/pdfHelpers';
import { calculateMilestones } from '../utils/milestoneCalculator';
import controlPanel from '../data/control-panel.json';

const boothSizes = controlPanel.boothSizes;

// Register fonts (using system fonts)
Font.register({
  family: 'Helvetica',
  fonts: [
    { src: 'Helvetica' },
    { src: 'Helvetica-Bold', fontWeight: 'bold' },
  ]
});

// Define styles
const styles = StyleSheet.create({
  page: {
    flexDirection: 'column',
    backgroundColor: '#FFFFFF',
    padding: 40,
    fontFamily: 'Helvetica',
    fontSize: 12,
    lineHeight: 1.5,
    color: '#2c2c2c',
  },
  coverPage: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1e3a5f',
    marginBottom: 40,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 18,
    color: '#1e3a5f',
    marginBottom: 8,
    textAlign: 'center',
  },
  sectionHeader: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e3a5f',
    marginTop: 30,
    marginBottom: 15,
    borderBottomWidth: 2,
    borderBottomColor: '#1e3a5f',
    paddingBottom: 5,
  },
  text: {
    fontSize: 12,
    marginBottom: 5,
  },
  boldText: {
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  coverInfo: {
    fontSize: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  coverDate: {
    fontSize: 14,
    marginTop: 40,
    textAlign: 'center',
    color: '#666',
  },
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 40,
    right: 40,
    textAlign: 'center',
    fontSize: 10,
    color: '#999',
  },
  pageNumber: {
    position: 'absolute',
    bottom: 30,
    right: 40,
    fontSize: 10,
    color: '#999',
  },
  summaryBox: {
    backgroundColor: '#f5f7fa',
    padding: 20,
    marginVertical: 20,
    borderRadius: 5,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  metricLabel: {
    fontSize: 12,
    color: '#666',
  },
  metricValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1e3a5f',
  },
  table: {
    marginTop: 10,
    marginBottom: 20,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#1e3a5f',
    color: '#fff',
    padding: 8,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  tableCol1: {
    flex: 3,
    fontSize: 11,
  },
  tableCol2: {
    flex: 1,
    fontSize: 11,
    textAlign: 'center',
  },
  tableCol3: {
    flex: 1,
    fontSize: 11,
    textAlign: 'right',
  },
  tableCol4: {
    flex: 1,
    fontSize: 11,
    textAlign: 'right',
  },
  tableHeaderText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#fff',
  },
  sectionTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 8,
    backgroundColor: '#f5f7fa',
    marginBottom: 10,
  },
  totalLabel: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  totalValue: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1e3a5f',
  },
  grandTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 15,
    backgroundColor: '#1e3a5f',
    marginTop: 20,
  },
  grandTotalLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  grandTotalValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  terms: {
    marginTop: 20,
    lineHeight: 1.8,
  },
  termItem: {
    marginBottom: 10,
    fontSize: 11,
  },
});

const ProposalPDF = ({ estimate, settings }) => {
  const clientData = toClientView(estimate, settings);

  if (!clientData) return null;

  const booth = boothSizes.find(b => b.name === clientData.boothSize);
  const squareFeet = booth ? booth.width * booth.depth : 0;
  const dimensions = booth ? `${booth.width}' × ${booth.depth}'` : clientData.boothSize;

  return (
    <Document>
      {/* PAGE 1 - COVER */}
      <Page size="A4" style={[styles.page, styles.coverPage]}>
        <Text style={styles.title}>EXHIBIT ESTIMATE PROPOSAL</Text>

        <View style={{ marginVertical: 40 }}>
          <Text style={styles.coverInfo}>{clientData.clientName}</Text>
          <Text style={styles.coverInfo}>{clientData.showName}</Text>
          <Text style={styles.coverInfo}>Booth Size: {dimensions}</Text>
        </View>

        <View style={{ marginTop: 60 }}>
          <Text style={styles.coverDate}>Date Prepared: {formatProposalDate(clientData.date)}</Text>
          {estimate.settings?.jobNumber && (
            <Text style={styles.coverDate}>Job Number: {estimate.settings.jobNumber}</Text>
          )}
          <Text style={styles.coverDate}>Prepared By: {clientData.estimator || 'TBD'}</Text>
          <Text style={styles.coverDate}>Account Executive: {clientData.ae || 'TBD'}</Text>
          {estimate.settings?.builder && (
            <Text style={styles.coverDate}>Builder: {estimate.settings.builder}</Text>
          )}
        </View>

        <Text style={styles.footer}>CONFIDENTIAL</Text>
      </Page>

      {/* PAGE 2 - EXECUTIVE SUMMARY */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.sectionHeader}>EXECUTIVE SUMMARY</Text>

        <Text style={styles.text}>
          This proposal outlines the estimated costs for a {dimensions} exhibit at {clientData.showName}
          for {clientData.clientName}. The comprehensive package includes construction, field services,
          graphics production, crating, freight, and project management to deliver a turnkey exhibit solution.
        </Text>

        <View style={styles.summaryBox}>
          <Text style={{ fontSize: 14, fontWeight: 'bold', marginBottom: 15, color: '#1e3a5f' }}>
            KEY PROJECT METRICS
          </Text>

          <View style={styles.metricsRow}>
            <Text style={styles.metricLabel}>Total Investment:</Text>
            <Text style={styles.metricValue}>{formatCurrency(clientData.grandTotal)}</Text>
          </View>

          <View style={styles.metricsRow}>
            <Text style={styles.metricLabel}>Booth Size:</Text>
            <Text style={styles.metricValue}>{dimensions}</Text>
          </View>

          <View style={styles.metricsRow}>
            <Text style={styles.metricLabel}>Square Feet:</Text>
            <Text style={styles.metricValue}>{squareFeet} SF</Text>
          </View>

          <View style={styles.metricsRow}>
            <Text style={styles.metricLabel}>Production City:</Text>
            <Text style={styles.metricValue}>{clientData.city || 'TBD'}</Text>
          </View>
        </View>

        <Text style={styles.pageNumber}>Page 2</Text>
      </Page>

      {/* PAGE 3-5 - DETAILED ESTIMATE */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.sectionHeader}>DETAILED ESTIMATE</Text>

        {/* Worksheets (Parts) */}
        {clientData.worksheets && clientData.worksheets.length > 0 && (
          <>
            {clientData.worksheets.map((worksheet, wsIndex) => (
              <View key={wsIndex} style={{ marginBottom: 20 }}>
                <Text style={styles.subtitle}>{worksheet.name}</Text>
                {worksheet.description && (
                  <Text style={{ fontSize: 10, color: '#666', marginBottom: 10 }}>{worksheet.description}</Text>
                )}
                <View style={styles.table}>
                  <View style={styles.tableHeader}>
                    <Text style={[styles.tableCol1, styles.tableHeaderText]}>Description</Text>
                    <Text style={[styles.tableCol2, styles.tableHeaderText]}>Qty</Text>
                    <Text style={[styles.tableCol3, styles.tableHeaderText]}>Unit Price</Text>
                    <Text style={[styles.tableCol4, styles.tableHeaderText]}>Total</Text>
                  </View>
                  {worksheet.items.map((item, index) => (
                    <View key={index} style={styles.tableRow}>
                      <Text style={styles.tableCol1}>{item.description}</Text>
                      <Text style={styles.tableCol2}>{item.qty}</Text>
                      <Text style={styles.tableCol3}>{formatCurrency(item.sellPrice)}</Text>
                      <Text style={styles.tableCol4}>{formatCurrency(item.totalSellPrice)}</Text>
                    </View>
                  ))}
                </View>
                <View style={styles.sectionTotal}>
                  <Text style={styles.totalLabel}>{worksheet.name} Subtotal:</Text>
                  <Text style={styles.totalValue}>{formatCurrency(worksheet.total)}</Text>
                </View>
              </View>
            ))}
            {clientData.partsConstructionTotal > 0 && (
              <View style={styles.sectionTotal}>
                <Text style={styles.totalLabel}>All Worksheets Total:</Text>
                <Text style={styles.totalValue}>{formatCurrency(clientData.partsConstructionTotal)}</Text>
              </View>
            )}
          </>
        )}

        {/* Section A: Construction (Budget Items) */}
        {clientData.budgetItems.length > 0 && (
          <>
            <Text style={styles.subtitle}>Section A: Construction Items</Text>
            <View style={styles.table}>
              <View style={styles.tableHeader}>
                <Text style={[styles.tableCol1, styles.tableHeaderText]}>Description</Text>
                <Text style={[styles.tableCol2, styles.tableHeaderText]}>Qty</Text>
                <Text style={[styles.tableCol3, styles.tableHeaderText]}>Unit Price</Text>
                <Text style={[styles.tableCol4, styles.tableHeaderText]}>Total</Text>
              </View>
              {clientData.budgetItems.map((item, index) => (
                <View key={index} style={styles.tableRow}>
                  <Text style={styles.tableCol1}>{item.description}</Text>
                  <Text style={styles.tableCol2}>{item.qty}</Text>
                  <Text style={styles.tableCol3}>{formatCurrency(item.sellPrice)}</Text>
                  <Text style={styles.tableCol4}>{formatCurrency(item.totalSellPrice)}</Text>
                </View>
              ))}
            </View>
            <View style={styles.sectionTotal}>
              <Text style={styles.totalLabel}>Section A Subtotal:</Text>
              <Text style={styles.totalValue}>{formatCurrency(clientData.constructionTotal)}</Text>
            </View>
          </>
        )}

        {/* Section B: Field Services */}
        {clientData.fieldItems.length > 0 && (
          <>
            <Text style={styles.subtitle}>Section B: Field Services</Text>
            <View style={styles.table}>
              <View style={styles.tableHeader}>
                <Text style={[styles.tableCol1, styles.tableHeaderText]}>Description</Text>
                <Text style={[styles.tableCol2, styles.tableHeaderText]}>Qty</Text>
                <Text style={[styles.tableCol3, styles.tableHeaderText]}>Unit Price</Text>
                <Text style={[styles.tableCol4, styles.tableHeaderText]}>Total</Text>
              </View>
              {clientData.fieldItems.map((item, index) => (
                <View key={index} style={styles.tableRow}>
                  <Text style={styles.tableCol1}>{item.description}</Text>
                  <Text style={styles.tableCol2}>{item.qty}</Text>
                  <Text style={styles.tableCol3}>{formatCurrency(item.sellPrice)}</Text>
                  <Text style={styles.tableCol4}>{formatCurrency(item.totalSellPrice)}</Text>
                </View>
              ))}
            </View>
            <View style={styles.sectionTotal}>
              <Text style={styles.totalLabel}>Section B Subtotal:</Text>
              <Text style={styles.totalValue}>{formatCurrency(clientData.fieldServicesTotal)}</Text>
            </View>
          </>
        )}

        <Text style={styles.pageNumber}>Page 3</Text>
      </Page>

      {/* Continuation of detailed estimate */}
      <Page size="A4" style={styles.page}>
        {/* Section C: Graphics */}
        {clientData.graphics.length > 0 && (
          <>
            <Text style={styles.subtitle}>Section C: Graphics</Text>
            <View style={styles.table}>
              <View style={styles.tableHeader}>
                <Text style={[styles.tableCol1, styles.tableHeaderText]}>Description</Text>
                <Text style={[styles.tableCol2, styles.tableHeaderText]}>Qty</Text>
                <Text style={[styles.tableCol3, styles.tableHeaderText]}>Unit Price</Text>
                <Text style={[styles.tableCol4, styles.tableHeaderText]}>Total</Text>
              </View>
              {clientData.graphics.map((item, index) => (
                <View key={index} style={styles.tableRow}>
                  <Text style={styles.tableCol1}>{item.description}</Text>
                  <Text style={styles.tableCol2}>{item.qty}</Text>
                  <Text style={styles.tableCol3}>{formatCurrency(item.sellPrice)}</Text>
                  <Text style={styles.tableCol4}>{formatCurrency(item.totalSellPrice)}</Text>
                </View>
              ))}
            </View>
            <View style={styles.sectionTotal}>
              <Text style={styles.totalLabel}>Section C Subtotal:</Text>
              <Text style={styles.totalValue}>{formatCurrency(clientData.graphicsTotal)}</Text>
            </View>
          </>
        )}

        {/* Section D: Crating */}
        {clientData.crates.length > 0 && (
          <>
            <Text style={styles.subtitle}>Section D: Crating</Text>
            <View style={styles.table}>
              <View style={styles.tableHeader}>
                <Text style={[styles.tableCol1, styles.tableHeaderText]}>Description</Text>
                <Text style={[styles.tableCol2, styles.tableHeaderText]}>Qty</Text>
                <Text style={[styles.tableCol3, styles.tableHeaderText]}>Unit Price</Text>
                <Text style={[styles.tableCol4, styles.tableHeaderText]}>Total</Text>
              </View>
              {clientData.crates.map((item, index) => (
                <View key={index} style={styles.tableRow}>
                  <Text style={styles.tableCol1}>{item.description}</Text>
                  <Text style={styles.tableCol2}>{item.qty}</Text>
                  <Text style={styles.tableCol3}>{formatCurrency(item.sellPrice)}</Text>
                  <Text style={styles.tableCol4}>{formatCurrency(item.totalSellPrice)}</Text>
                </View>
              ))}
            </View>
            <View style={styles.sectionTotal}>
              <Text style={styles.totalLabel}>Section D Subtotal:</Text>
              <Text style={styles.totalValue}>{formatCurrency(clientData.cratesTotal)}</Text>
            </View>
          </>
        )}

        <Text style={styles.pageNumber}>Page 4</Text>
      </Page>

      {/* Final page with overhead and totals */}
      <Page size="A4" style={styles.page}>
        {/* Section E: Overhead/PM */}
        <Text style={styles.subtitle}>Section E: Overhead & Project Management</Text>
        <View style={styles.table}>
          <View style={styles.tableRow}>
            <Text style={styles.tableCol1}>Project Management & Coordination</Text>
            <Text style={styles.tableCol2}>1</Text>
            <Text style={styles.tableCol3}>{formatCurrency(clientData.overhead)}</Text>
            <Text style={styles.tableCol4}>{formatCurrency(clientData.overhead)}</Text>
          </View>
        </View>
        <View style={styles.sectionTotal}>
          <Text style={styles.totalLabel}>Section E Subtotal:</Text>
          <Text style={styles.totalValue}>{formatCurrency(clientData.overheadTotal)}</Text>
        </View>

        {/* Freight if present */}
        {clientData.freight > 0 && (
          <>
            <Text style={styles.subtitle}>Freight</Text>
            <View style={styles.table}>
              <View style={styles.tableRow}>
                <Text style={styles.tableCol1}>Freight & Shipping</Text>
                <Text style={styles.tableCol2}>1</Text>
                <Text style={styles.tableCol3}>{formatCurrency(clientData.freight)}</Text>
                <Text style={styles.tableCol4}>{formatCurrency(clientData.freight)}</Text>
              </View>
            </View>
            <View style={styles.sectionTotal}>
              <Text style={styles.totalLabel}>Freight Subtotal:</Text>
              <Text style={styles.totalValue}>{formatCurrency(clientData.freightTotal)}</Text>
            </View>
          </>
        )}

        {/* Grand Total */}
        <View style={styles.grandTotal}>
          <Text style={styles.grandTotalLabel}>TOTAL INVESTMENT</Text>
          <Text style={styles.grandTotalValue}>{formatCurrency(clientData.grandTotal)}</Text>
        </View>

        {/* Multi-Year Pricing if enabled */}
        {estimate.settings?.multiYear?.enabled && (
          <View style={{ marginTop: 20 }}>
            <Text style={styles.subtitle}>Multi-Year Pricing Options</Text>
            <View style={styles.table}>
              <View style={styles.tableHeader}>
                <Text style={[styles.tableCol1, styles.tableHeaderText]}>Year</Text>
                <Text style={[styles.tableCol2, styles.tableHeaderText]}>Base Price</Text>
                <Text style={[styles.tableCol3, styles.tableHeaderText]}>Discount</Text>
                <Text style={[styles.tableCol4, styles.tableHeaderText]}>Final Price</Text>
              </View>
              {[0, 1, 2].map((yearIndex) => {
                const discount = estimate.settings?.multiYear?.discounts?.[yearIndex] || 0;
                const basePrice = clientData.grandTotal;
                const finalPrice = basePrice * (1 - discount / 100);
                return (
                  <View key={yearIndex} style={styles.tableRow}>
                    <Text style={styles.tableCol1}>Year {yearIndex + 1}</Text>
                    <Text style={styles.tableCol2}>{formatCurrency(basePrice)}</Text>
                    <Text style={styles.tableCol3}>{discount}%</Text>
                    <Text style={styles.tableCol4}>{formatCurrency(finalPrice)}</Text>
                  </View>
                );
              })}
            </View>
            <View style={styles.sectionTotal}>
              <Text style={styles.totalLabel}>3-Year Total Investment:</Text>
              <Text style={styles.totalValue}>
                {formatCurrency(
                  [0, 1, 2].reduce((acc, i) => {
                    const discount = estimate.settings?.multiYear?.discounts?.[i] || 0;
                    return acc + (clientData.grandTotal * (1 - discount / 100));
                  }, 0)
                )}
              </Text>
            </View>
          </View>
        )}

        <Text style={styles.pageNumber}>Page 5</Text>
      </Page>

      {/* SCHEDULE PAGE - if show dates are provided */}
      {estimate.showOpenDate && (
        <Page size="A4" style={styles.page}>
          <Text style={styles.sectionHeader}>SCHEDULE OF ACTIVITIES</Text>

          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <Text style={[styles.tableCol1, styles.tableHeaderText]}>Milestone</Text>
              <Text style={[styles.tableCol2, styles.tableHeaderText]}>Date</Text>
              <Text style={[styles.tableCol3, styles.tableHeaderText]}>Days from Show</Text>
              <Text style={[styles.tableCol4, styles.tableHeaderText]}>Description</Text>
            </View>
            {calculateMilestones(
              estimate.showOpenDate,
              estimate.showCloseDate,
              estimate.settings?.productionDays
            ).map((milestone, index) => (
              <View key={index} style={styles.tableRow}>
                <Text style={styles.tableCol1}>{milestone.name}</Text>
                <Text style={styles.tableCol2}>{milestone.dateString}</Text>
                <Text style={styles.tableCol3}>
                  {milestone.daysFromOpen === 0
                    ? 'Show Day'
                    : milestone.daysFromOpen > 0
                    ? `+${milestone.daysFromOpen} days`
                    : `${milestone.daysFromOpen} days`}
                </Text>
                <Text style={styles.tableCol4}>{milestone.description}</Text>
              </View>
            ))}
          </View>

          <View style={{ marginTop: 20 }}>
            <Text style={styles.text}>• All dates are calculated based on show open date</Text>
            <Text style={styles.text}>• Production lead time: {estimate.settings?.productionDays || 30} days</Text>
            <Text style={styles.text}>• Schedule subject to change based on client approval timing</Text>
          </View>

          <Text style={styles.pageNumber}>Page 6</Text>
        </Page>
      )}

      {/* PAGE 6 - TERMS */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.sectionHeader}>TERMS & CONDITIONS</Text>

        <View style={styles.terms}>
          <View style={styles.termItem}>
            <Text style={styles.boldText}>Payment Terms:</Text>
            <Text style={styles.text}>• 50% deposit due upon approval of proposal</Text>
            <Text style={styles.text}>• Balance due 10 days prior to shipment</Text>
            <Text style={styles.text}>• Net 30 terms available with approved credit</Text>
          </View>

          <View style={styles.termItem}>
            <Text style={styles.boldText}>Change Orders:</Text>
            <Text style={styles.text}>• Any modifications to the approved design after production begins will be subject to change order fees</Text>
            <Text style={styles.text}>• Change orders must be approved in writing before implementation</Text>
            <Text style={styles.text}>• Rush charges may apply for changes requested within 30 days of show date</Text>
          </View>

          <View style={styles.termItem}>
            <Text style={styles.boldText}>Validity:</Text>
            <Text style={styles.text}>• This estimate is valid for 30 days from the date of preparation</Text>
            <Text style={styles.text}>• Pricing subject to change based on material costs and availability</Text>
          </View>

          <View style={styles.termItem}>
            <Text style={styles.boldText}>Show Services:</Text>
            <Text style={styles.text}>• Client is responsible for ordering and payment of all show services</Text>
            <Text style={styles.text}>• This includes electrical, rigging, carpet, lead retrieval, and other venue services</Text>
            <Text style={styles.text}>• We can assist with service ordering upon request</Text>
          </View>

          <View style={styles.termItem}>
            <Text style={styles.boldText}>Additional Terms:</Text>
            <Text style={styles.text}>• Estimate assumes standard union labor rates and normal working hours</Text>
            <Text style={styles.text}>• Overtime, weekend, or holiday work will incur additional charges</Text>
            <Text style={styles.text}>• Storage fees may apply if exhibit is not shipped within 30 days after show</Text>
            <Text style={styles.text}>• Travel expenses for field supervisors are additional unless specified</Text>
          </View>

          <View style={styles.termItem}>
            <Text style={styles.boldText}>Cancellation Policy:</Text>
            <Text style={styles.text}>• Cancellations must be made in writing</Text>
            <Text style={styles.text}>• Client is responsible for all costs incurred up to cancellation date</Text>
            <Text style={styles.text}>• Deposits are non-refundable after production begins</Text>
          </View>
        </View>

        <Text style={styles.pageNumber}>Page {estimate.showOpenDate ? 7 : 6}</Text>
        <Text style={styles.footer}>© 2026 - Confidential Proposal</Text>
      </Page>
    </Document>
  );
};

export default ProposalPDF;