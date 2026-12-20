const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const sql = require("mssql");
// one connection pool per database + tenant on every query (see helper/db/dbRuntime.js)
require("./helper/db/dbRuntime").install();
const router = express.Router();
const cors = require("cors");
const authenticateToken = require('./middleware');   
const multer = require("multer"); 
// Import the socket server logic
const { initSocketServer } = require("./socket/socketServer");


const {uploadDocument,getDynamicCreatedTablesWithModules,getMainModules,createNewTable, getDynamicCreatedTables,getTableDetailsById,getSpecificTableField,saveDynamicTableData} = require('./controllers/createNewTableController')
const {signUp, tenantCreation,userCreation,sendOTP,varifyOTP,getAuditLog,signIn,refreshAccessToken,googleAuth,tenantSignIn} = require('./controllers/authController'); 

const {branchSaveUpdate,getBranchDetails,getBranchesList,orgProfileSaveUpdate,getOrgProfileList,getOrgProfileDetails,getOrgProfileDocuments} = require('./controllers/profileController'); 
const {customerSaveUpdate,deleteCustomerContact,getCustomerList,getCustomerDetails,getCustomerDocuments} = require('./controllers/customerController'); 
const {approvalWorkFlowSaveUpdate,getApprovalWorkFlowDetails,getApprovalWorkFlowsList} = require('./controllers/approvalWorkFlowController'); 

const {quotationChangeStatus,sendQuotation,getQuotationStatus,quotationSaveUpdate,deleteQuotationItem,getQuotationList,getQuotationDetails,getQuotationDocuments} = require('./controllers/quotationController'); 
const {employeeTransfer,getEmployeeTransfers,employeeBulkImport,salaryAdjustmentChangeStatus,getSalaryAdjustmentSchedule,getSalaryAdjustments,employeeSalaryAdjustmentSaveUpdate,getEmployeeReportAbscondingDocuments,getEmployeeReportAbscondingDetails,getEmployeeReportAbscondingList,employeeReportAbscondingSaveUpdate,getOutsourcedEmployees,outsourcedEmployeeSaveUpdate,getEmployeeRevisions,employeeRevisionSaveUpdate,employeeOneTimeAllowances,employeeDeductions,employeePayslips,employeeDeleteDeductionOrAllowance,employeeDeleteDocument,getPaySlip,getEmployeeExitClearanceDetails,getEmployeeExitClearanceList,employeeExitClearanceSaveUpdate,employeeOneTimeAllowanceSaveUpdate,employeeDeductionSaveUpdate,getEmployeeLeaveTypes,getEmployeeLeavesList,getEmployeeLeaveDetails,employeeLeaveSaveUpdate,employeeChangeStatus,getEmployeeStatus,employeeSaveUpdate,deleteEmployeeItem,getEmployeeList,getEmployeeDetails,getEmployeeDocuments} = require('./controllers/employeeController'); 
const {saveEmployeeEOS,releaseEmployeeEOS,releaseEmployeeSalary,holdEmployeeSalary,getPayrollConfiguration,payrollConfigurationSave,payrollSave,getPayrollHistory,getPayrollAccrualPreview,getPayrollPreview,getPayrollEmployeeDetails,getPayrollSummary,salaryComponentSaveUpdate,getSalaryComponentList,getSalaryComponentDetails,getSalaryComponentBenefitDetails,getSalaryComponentBenefitsList,salaryComponentBenefitSaveUpdate,getSalaryComponentDeductionDetails,getSalaryComponentDeductionsList,salaryComponentDeductionSaveUpdate} = require('./controllers/payrollController'); 
const {coaAllocationSaveUpdate,getCOAAllocations,getCOAAllocationDetails, getCOAAcountTypes,coaSaveUpdate,createDefaultCOASaveUpdate,coaSaveUpdateNew,getCOAList,getCOAListNew,getCOADetails,deleteCOAAccount} = require('./controllers/finance/coaController'); 
const {attendanceBulkImport,getEmployeeProjectWiseReport,getAttendanceReport,employeeAttendanceMasterSaveUpdate,attendanceSaveUpdate,getAttendanceList,getAttendanceMasterList} = require('./controllers/hr/attendanceController'); 



const {shiftSaveUpdate,getShiftDetails,getShiftsList} = require('./controllers/hr/shiftController'); 

const {getfinancialPeriodLocks,financialPeriodLockSave,financeConfigurationSave,getFinanceConfiguration} = require('./controllers/finance/financeConfigurationController'); 


const {getContractPaymentSchedule, getPurchaseContractLocations,getPurchaseContractsList,getPurchaseContractDetails, purchaseContractSaveUpdate, getAttendanceContractLocationsList,getAttendanceContractsList,getContractLocations,getLocationDetails,locationSaveUpdate,getPropertyDetails,propertySaveUpdate,projectSaveUpdate,contractSaveUpdate,getContractDetails,getProjectDetails,getContractsList} = require('./controllers/contract/contractController'); 
const {vendorSaveUpdate,getVendorDetails,getVendorsList} = require('./controllers/procurement/vendorController'); 
const {itemSaveUpdate,getItemDetails,getItemsList,getItemVariationsList,getItemsWithVariations} = require('./controllers/procurement/itemController'); 
const {prSaveUpdate,getPRDetails,getPRItems,getPRsList} = require('./controllers/procurement/prController'); 
const {poSaveUpdate,getPODetails,getGRNPOItems,getPOItems,deletePOItem,getPOsList,getPurchaseReport,procurementConfigurationSaveUpdate,getProcurementConfiguration} = require('./controllers/procurement/poController'); 
const {rfqSaveUpdate,getRFQDetails,getRFQsList,rfqChangeStatus,getRFQPOsList,deleteRFQItem} = require('./controllers/procurement/rfqController'); 
const {grnSaveUpdate,getGRNDetails,getGRNItems,getGRNsList,getPOPreviousGRns} = require('./controllers/procurement/grnController'); 
const {getInventoryGRNItems,getStockItems, stockOutSaveUpdate,stockTransferSaveUpdate,getInventoryStockTransfers, getInventoryStockOuts, getInventoryStockDetails, getInventoryStockOutDetails} = require('./controllers/procurement/inventoryController'); 

const {textileStockInGetDetails,textileStockInGetList, textileStockInSaveUpdate, getTextileStockItems,textileStockOutSaveUpdate,textileStockTransferSaveUpdate,getTextileInventoryStockTransfers, getTextileInventoryStockOuts, getTextileInventoryStockDetails, getTextileInventoryStockOutDetails,
textileStock_GeneralSelection,  textileStock_SpecificSelection,  textileOrder_Save,  textileOrder_UpdateStatus,
  textileOrder_Delete,  textileOrder_GetList,  textileOrder_GetByID,delivery_List,
  delivery_Detail,  delivery_Save,  delivery_UpdateStatus, delivery_AvailableInventory,
   textile_inventory_Summary,textile_inventory_List,textile_inventory_Rolls,
   getTextileSettings,
  saveTextileGeneralConfig,
  saveTextileUOMSettings,
  saveTextileCurrency,
  toggleTextileCurrency,
  saveTextileExchangeRate,  deleteTextileExchangeRate,  saveTextileConversionRule,  deleteTextileConversionRule,convertOrderToInvoice,
textile_Order_Aging, textile_Order_AgingDetails,textile_Order_ReceivedPayment
} = require('./controllers/textile/textileInventoryController'); 


const {manpowerRequirementSaveUpdate,getManpowerRequirementsList,getManpowerRequirementsDetails, manpowerRequirementDetailsDelete,getAgentsList,assignedAgentDelete,agentAssignmentSaveUpdate,candidateSaveUpdate, getCandidatesList, getManpowerRequirementsByAgent,getAssignedAgentTrades } = require('./controllers/overseas/manpowerRequirementController'); 
const {warehouseSaveUpdate,getWarehouseDetails,getWarehousesList} = require('./controllers/procurement/warehouseController'); 
const {crmLeadSaveUpdate,saveOrUpdateLeadStatusHistory,saveOrUpdateOpportunityStatusHistory,leadCallLogSaveOrUpdate,CRMEmailSaveOrUpdate,leadNoteSaveOrUpdate,leadMeetingSaveOrUpdate,opportunitysaveUpdate,getCRMOpportunity,getCRMOpportunityDetails,crmAccountSaveUpdate,crmContactSaveUpdate,getCRMAccount,getCRMContact,getCRMLeadDetails,getCRMLeadActivities,getCRMLeadsList} = require('./controllers/crm/crmLeadController'); 

const {agentSaveUpdate,getAgentDetails,getAllAgentsList} = require('./controllers/overseas/agentController');   
const {agencySaveUpdate,getAgencyDetails,getAllAgencysList} = require('./controllers/overseas/agencyController');


const {contactSaveUpdate,becomePartnerSaveUpdate} = require('./controllers/homeController'); 
const {getVatSettingsDetails,vatSettingsSaveUpdate,journalEntrySaveUpdate,getJournalEntrysList,getJournalLedgers,getTrailBalance,getProfitAndLoss,getCostCenterReport,getBalanceSheet,getCustomerInvoiceAging,getVatReturns,vatGenerateNextPeriod,getVatReturnsDetails,getBankTransections,getJournalEntryDetails} = require('./controllers/finance/JournalEntryController'); 
const {getTaxRate,getOrdersForInvoice,invoiceSaveUpdate,sendInvoice,getInvoicesList,getInvoiceDetails,getCustomerInvoice} = require('./controllers/finance/invoiceController'); 
const {getAppliedCreditInvoicesList,deleteAppliedInvoiceFromCreditNote, applycreditNoteOnInvoice,creditNoteSaveUpdate,getCreditNotesList,getCreditNoteDetails} = require('./controllers/finance/creditNoteController'); 

const {deleteAppliedAdvanceInvoice,advanceInvoiceSaveUpdate,getAdvanceInvoicesList,getAdvanceInvoiceDetails, getCustomerAdvanceInvoices} = require('./controllers/finance/advanceInvoiceController'); 


const {deleteAppliedBillFromCreditNote,getAppliedVendorCreditInvoicesList, applyVendorCreditNoteOnInvoice,vendorCreditNoteSaveUpdate,getVendorCreditNotesList,getVendorCreditNoteDetails} = require('./controllers/finance/vendorCreditNoteController'); 
const {getExpensesList,expenseSaveUpdate,getExpenseDetails,getPettyCashDetails,getPettyCashExpensesList} = require('./controllers/finance/expenseController'); 

const {getFinAdditionalFieldsList,finAdditionalFieldSaveUpdate,getFinAdditionalFieldDetails} = require('./controllers/finance/finAdditionalFieldController'); 
const {getBanksList,bankSaveUpdate,getBankDetails} = require('./controllers/finance/bankController'); 
const {costCenterTypeSaveUpdate,getCostCenterTypeDetails,getCostCenterTypesList,getCostCentersList,costCenterSaveUpdate,getCostCenterDetails} = require('./controllers/finance/costCenterController'); 

const {supplierBillSaveUpdate,getSupplierBillsList,getSupplierBillDetails} = require('./controllers/finance/supplierBillController'); 
const {makePaymentSaveUpdate,getMakePaymentsList,getMakePaymentDetails} = require('./controllers/finance/makePaymentController'); 


const {paymentSaveUpdate,getPaymentsList,getPaymentDetails,getCustomerPayment} = require('./controllers/finance/receiveablePaymentController'); 

// user roles

const {transactionAccessSaveOrUpdate,getTransectionAccessDetails,getTransectionAccesssList,getAllTransectionAccessWithPermissions} = require('./controllers/UserRole/transectionAccessSetupController'); 

const {roleSaveOrUpdate,assignRoleToUser,setUserModuleMenuConfig,getRoleDetails,getRolesList,getUsersRolesList,getUserPermissions,getUserMobileMenus,saveUserMobileMenus} = require('./controllers/UserRole/roleController');

const {getProfitAndLossDashboard,getAgingDashboard, getEmployeesByJoiningDate, getPurchaseContractByMonth, getPurchaseOrderByMonth, getPayrollByMonth} = require('./controllers/dashboardController'); 

const {getLicensesList,licenseSaveUpdate,getLicenseDetails, deleteLicenseDocument,getLicenseSummary} = require('./controllers/licanceManagement/licenceController'); 
const {getVisasList,visaSaveUpdate,getVisaDetails, deleteVisaDocument,getVisaSummary} = require('./controllers/licanceManagement/visaController'); 


const {landSaveUpdate,getLandsList, landDevFeasibilitySave,landDevFeasibilityGet,landDevFeasibilityList} = require('./controllers/propertyManagement/landController');
const {getDldBuildings,getDldTransactions,getDldTransactionGroups,getDldTransactionProcedures} = require('./controllers/propertyManagement/dubaiDataController');



const {laundryItemSaveUpdate,  laundryServiceSaveUpdate,  laundryOrderSaveUpdate,laundryChangeOrderStatus,  laundryOrderItemSaveUpdate,
    getLaundryItems,getLaundryCustomerDetails,deleteOrderItem,  getLaundryServices,  getLaundryPriceList, getLaundryOrders,getLaundryOrderDetails,  getLaundryOrderItems
} = require('./controllers/laundry/laundryController'); 

const {retailItemSaveUpdate,  retailServiceSaveUpdate,  retailOrderSaveUpdate,retailChangeOrderStatus,  retailOrderItemSaveUpdate,
    getRetailItems,getRetailCustomerDetails,  getRetailServices,  getRetailPriceList, getRetailOrders,getRetailOrderDetails,  getRetailOrderItems
} = require('./controllers/retail/retailController'); 


const {getAppsList,tenantModuleSubscription} = require('./controllers/tenantController');

const { agencySaveUpdate:mazdoorAgencySaveUpdate, getAgenciesList:getMazdoorAgenciesList, getAgencyDetails:getMazdoorAgencyDetails, agencyAcceptDeclineMpr, grantAgencyPortalAccess, getAgenciesForAssignment } = require('./controllers/mazdoor/agencyController');
const { agentSaveUpdate:mazdoorAgentSaveUpdate, getAgentsList:getMazdoorAgentsList, getAgentDetails:getMazdoorAgentDetails, grantAgentPortalAccess, getAgentsForAssignment, portalAgentCreate, portalAgentResendCredentials, portalAgentUpdate } = require('./controllers/mazdoor/agentController');
const { manpowerRequestSaveUpdate, getManpowerRequestsList, getManpowerRequestsForAgency, getManpowerRequestDetails, deleteManpowerRequest } = require('./controllers/mazdoor/manpowerRequestController');
const { agentTradeAssignmentSaveUpdate, getMazdoorAgentTradeAssignments, deleteAgentTradeAssignment, subMprGenerate, subMprAcceptDecline, getAgentSubMprs, getSubMprsForRequest } = require('./controllers/mazdoor/agentTradeAssignmentController');
const { candidateSaveUpdate:mazdoorCandidateSaveUpdate, getCandidatesList:getMazdoorCandidatesList, deleteCandidate:deleteMazdoorCandidate, candidateStageUpdate, getOnboardingTrades, getOnboardingScreenInfo, getOnboardingScreensList, onboardingScreenSaveUpdate, getOnboardingStats } = require('./controllers/mazdoor/candidateController');
const { interviewScheduleSaveUpdate, getInterviewSchedule } = require('./controllers/mazdoor/interviewScheduleController');
const { portalSignup, portalLogin, getPortalProfile, updatePortalProfile, changePortalPassword } = require('./controllers/mazdoor/portalController');

// Salon (barber commission & billing) — SQL in Frontend/sql/Salon
const { getSalonState, getSalonMonth, saveSalonSettings, initializeSalon } = require('./controllers/salon/stateController');
const { saveStaff: salonSaveStaff, saveRule: salonSaveRule, saveService: salonSaveService, saveProduct: salonSaveProduct, getCustomer: salonGetCustomer } = require('./controllers/salon/mastersController');
const { saveBill: salonSaveBill, syncBills: salonSyncBills, listBills: salonListBills, editBill: salonEditBill, cancelBill: salonCancelBill } = require('./controllers/salon/billController');
const { saveAdjustment: salonSaveAdjustment, deleteAdjustment: salonDeleteAdjustment, saveExpense: salonSaveExpense, deleteExpense: salonDeleteExpense, getClosingExpected: salonClosingExpected, closeDay: salonCloseDay, reopenDay: salonReopenDay, listPayouts: salonListPayouts, markPayoutPaid: salonMarkPayoutPaid, undoPayout: salonUndoPayout } = require('./controllers/salon/financeController');
const { getDashboard: salonDashboard, reportBarbers: salonReportBarbers, reportServices: salonReportServices, reportProfitLoss: salonReportProfitLoss, reportAuditLog: salonReportAuditLog } = require('./controllers/salon/reportController');
const { barberLogin: salonBarberLogin, barberHome: salonBarberHome } = require('./controllers/salon/barberController');
const { authenticateBarber: salonAuthenticateBarber } = require('./controllers/salon/_shared');

const {enroll,checkIn,warmup, getAttendanceSummary, getAttendanceEnrolledEmployees, getAttendancePendingEnrollmentEmployees, getAttendanceStatusWiseDetails, 
saveFingerprintTemplate, getEmployeeFingers, deleteFinger, deleteAllFingers, getAttendanceEmployeeTimeline, logFingerprintPunch,getAllFingerprintTemplates,getPendingFingerprintEnrollments,
getAttendanceLogSummary, getAttendanceListView,  getEmployeeLogs,  getProjectMatrix, getEmployeeMatrix,
regularizeAttendance,
  
 } = require('./controllers/biometricAttendanceController');

const { receiveEvent: hikReceiveEvent } = require('./controllers/hr/hikEventsController');
const { getMachineAttendanceSummary, getMachineAttendanceDaily, getMachineAttendancePunches, getMachineAttendanceDevices, searchMachineLinkEmployees, linkMachineEmployee } = require('./controllers/hr/hikAttendanceReportController');
const { getTimesheet, saveRegularization, getRegularizationHistory, submitTimesheet, getTimesheetBatches, getTimesheetBatchLines, timesheetBatchAction, timesheetBatchApply } = require('./controllers/hr/attendanceTimesheetController');
const { getPendingApprovals, approvalAction } = require('./controllers/approvalInboxController');


 
const app = express();
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));


app.use(cors());

// Uploaded documents, when STORAGE_DRIVER=local (see services/storage.js).
// Public like the Azure container was: the unguessable key is the access token.
const storageService = require("./services/storage");
app.use(`/${storageService.CONTAINER_NAME}`, storageService.localFilesRouter());



// const storage = multer.diskStorage({
//     destination: function (req, file, cb) {
//         cb(null, "uploads/"); // Adjust the upload path as needed
//     },
//     filename: function (req, file, cb) {
//         cb(null, Date.now() + "-" + file.originalname);
//     }
// });

// const upload = multer({ storage: storage }).fields([
//     { name: "logo", maxCount: 1 },         // Accepts 1 file for logo
//     { name: "attachments", maxCount: 5 }   // Accepts multiple files for attachments
// ]);

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, "uploads/");
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + "-" + file.originalname);
    }
});

const upload = multer({
    storage: storage,
    limits: { 
        fileSize: 10 * 1024 * 1024,  
        fieldSize: 10 * 1024 * 1024 
    } 
}).fields([
    { name: "logo", maxCount: 1 },
    { name: "img", maxCount: 1 }, 
    { name: "attachments", maxCount: 5 }, 
    { name: "documents", maxCount: 5 },   
]);

const expenseUpload = multer({
  storage: storage,
  limits: { 
      fileSize: 10 * 1024 * 1024,
      fieldSize: 10 * 1024 * 1024
  }
}).any();

const employeeUpload = multer({
    storage: storage,
    limits: { 
        fileSize: 10 * 1024 * 1024,
        fieldSize: 10 * 1024 * 1024  
    }
}).any(); 

const documentUpload = multer({
    storage: storage,
    limits: { 
        fileSize: 10 * 1024 * 1024,
        fieldSize: 10 * 1024 * 1024  
    }
}).any(); 




const dynamicFileUpload = multer({ dest: "uploads/" });

// Mazdoor forms use varying file field names (documents, attachments, photo,
// passportDoc, attachment) across screens, so .any() + req.files.find/filter
// by fieldname (see controllers/mazdoor/_shared.js) is simpler than listing
// every field explicitly like the shared `upload` config above.
const mazdoorUpload = multer({
    storage: storage,
    limits: {
        fileSize: 10 * 1024 * 1024,
        fieldSize: 10 * 1024 * 1024
    }
}).any();

// Hikvision face events can include picture parts; keep in memory, ignore files.
const hikUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 2 * 1024 * 1024,
        files: 5,
        fields: 20
    }
}).any();



app.get('/',(req,res)=>{
    return res.json('Hi, am backend');
});

router.get('/protected', authenticateToken, (req, res) => {
    res.json({ message: 'This is a protected route!', user: req.user });
});

app.use('/api', router);

// auth routes
app.post('/api/signup',express.json(),signUp );
app.post('/api/signin',express.json(),signIn );
app.post('/api/refresh-token',express.json(),refreshAccessToken );
app.post('/api/tenant-signin',express.json(),tenantSignIn );
app.post('/api/google-auth',express.json(),googleAuth );




app.post('/api/tenant/account-creation',express.json(),tenantCreation );
app.post('/api/all-apps',authenticateToken,express.json(),getAppsList);
app.post('/api/tenant/app-subscription',authenticateToken,express.json(),tenantModuleSubscription);





app.post('/api/send-otp',express.json(),upload,sendOTP );

app.post('/api/varify-otp',express.json(),varifyOTP );
 
app.post('/api/audit-logs',authenticateToken,express.json(),upload,getAuditLog );



app.post('/api/contact-info/save-update',express.json(),upload,contactSaveUpdate );
app.post('/api/become-partner/save-update',express.json(),upload,becomePartnerSaveUpdate );



app.get('/users',authenticateToken,getDynamicCreatedTables);
app.post('/api/get-all-dynamics-tables',authenticateToken,express.json(),getDynamicCreatedTables);
app.post('/api/get-main-modules',authenticateToken,express.json(),getMainModules);
app.post('/api/modules-dynamic-screens',authenticateToken,express.json(),getDynamicCreatedTablesWithModules);


 
//  ----------- public url


app.post('/api/create-new-table',authenticateToken,express.json(),createNewTable );
app.post('/api/get-reference',authenticateToken,express.json(),getTableDetailsById );
app.post('/api/get-reference-fields',authenticateToken,express.json(),getSpecificTableField );

app.post('/api/save-dynamic-table-data',authenticateToken,express.json(),dynamicFileUpload.single("file"),saveDynamicTableData );

app.post('/api/upload-document',authenticateToken,express.json(), dynamicFileUpload.single("file"),uploadDocument );

// profile controller

app.post('/api/org-profile',authenticateToken,express.json(),upload,orgProfileSaveUpdate );
app.post('/api/org-profile-list',authenticateToken,express.json(),getOrgProfileList );
app.post('/api/org-profile-details',authenticateToken,express.json(),getOrgProfileDetails );
app.post('/api/org-profile-documents',authenticateToken,express.json(),getOrgProfileDocuments );

// branch
app.post('/api/branch/save-update',authenticateToken,express.json(),upload,branchSaveUpdate );
app.post('/api/branch',authenticateToken,express.json(),getBranchDetails );
app.post('/api/branches',authenticateToken,express.json(),getBranchesList );

// customer controller
app.post('/api/customer-save-update',authenticateToken,express.json(),upload,customerSaveUpdate );
app.post('/api/customers',authenticateToken,express.json(),getCustomerList );
app.post('/api/customer',authenticateToken,express.json(),getCustomerDetails );
app.post('/api/customer/documents',authenticateToken,express.json(),getCustomerDocuments );
app.post('/api/customer/contact/delete',authenticateToken,express.json(),deleteCustomerContact );
//end customer controller

// approvel work flow
app.post('/api/approvalmanagement/save-update',authenticateToken,express.json(),upload,approvalWorkFlowSaveUpdate );
app.post('/api/approvalmanagements',authenticateToken,express.json(),getApprovalWorkFlowsList );
app.post('/api/approvalmanagement',authenticateToken,express.json(),getApprovalWorkFlowDetails );


app.post('/api/contract/save-update',authenticateToken,express.json(),upload,contractSaveUpdate ); 

app.post('/api/contract',authenticateToken,express.json(),getContractDetails );
app.post('/api/contracts',authenticateToken,express.json(),getContractsList );
app.post('/api/attendance/contracts',authenticateToken,express.json(),getAttendanceContractsList );
app.post('/api/attendance/contract/locations',authenticateToken,express.json(),getAttendanceContractLocationsList );

app.post('/api/project/save-update',authenticateToken,express.json(),upload,projectSaveUpdate ); 
app.post('/api/project',authenticateToken,express.json(),getProjectDetails );
 

app.post('/api/purchase-contract/save-update',authenticateToken,express.json(),upload,purchaseContractSaveUpdate ); 
app.post('/api/purchase-contract',authenticateToken,express.json(),getPurchaseContractDetails );
app.post('/api/purchase-contracts',authenticateToken,express.json(),getPurchaseContractsList );
app.post('/api/purchase-contract/locations',authenticateToken,express.json(),getPurchaseContractLocations );
app.post('/api/purchase-contract/payment-schedule',authenticateToken,express.json(),getContractPaymentSchedule );




app.post('/api/property/save-update',authenticateToken,express.json(),upload,propertySaveUpdate ); 
app.post('/api/property',authenticateToken,express.json(),getPropertyDetails );
app.post('/api/properties',authenticateToken,express.json(),getPropertyDetails );
 

app.post('/api/location/save-update',authenticateToken,express.json(),upload,locationSaveUpdate ); 
app.post('/api/location',authenticateToken,express.json(),getLocationDetails );
app.post('/api/locations',authenticateToken,express.json(),getLocationDetails );

app.post('/api/contract/locations',authenticateToken,express.json(),getContractLocations );


 


//end contract controller


app.post('/api/vendor/save-update',authenticateToken,express.json(),upload,vendorSaveUpdate ); 
app.post('/api/vendor',authenticateToken,express.json(),getVendorDetails );
app.post('/api/vendors',authenticateToken,express.json(),getVendorsList );
 
//end vendor controller

app.post('/api/item/save-update',authenticateToken,express.json(),upload,itemSaveUpdate ); 
app.post('/api/item',authenticateToken,express.json(),getItemDetails );
app.post('/api/items',express.json(),authenticateToken,getItemsList );
app.post('/api/item/variations',express.json(),getItemVariationsList );
app.post('/api/items-variations',express.json(),getItemsWithVariations );

 
//end item controller

app.post('/api/pr/save-update',authenticateToken,express.json(),upload,prSaveUpdate ); 
app.post('/api/pr',authenticateToken,express.json(),getPRDetails );
app.post('/api/pr-items',authenticateToken,express.json(),getPRItems );

app.post('/api/prs',authenticateToken,express.json(),getPRsList );
//end pr controller
 
app.post('/api/po/save-update',authenticateToken,express.json(),upload,poSaveUpdate ); 
app.post('/api/po',authenticateToken,express.json(),getPODetails );
app.post('/api/po-items',authenticateToken,express.json(),getPOItems );
app.post('/api/po-item/delete',authenticateToken,express.json(),deletePOItem );
app.post('/api/grn/po-items',authenticateToken,express.json(),getGRNPOItems );

app.post('/api/pos',authenticateToken,express.json(),getPOsList );
app.post('/api/procurement/purchase-report',authenticateToken,express.json(),getPurchaseReport );

app.post('/api/procurement/purchase-report',authenticateToken,express.json(),getPurchaseReport );


router.post('/procurement/configuration/save-update',authenticateToken,express.json(),upload,procurementConfigurationSaveUpdate);
router.post('/procurement/configuration', authenticateToken,express.json(),getProcurementConfiguration);


//end po controller

// inventory

app.post('/api/inventory/grn-items',authenticateToken,express.json(),getInventoryGRNItems );
app.post('/api/inventory/stock-items',authenticateToken,express.json(),getStockItems); 
app.post('/api/inventory/stock-out/save-update',authenticateToken,express.json(),upload,stockOutSaveUpdate ); 
app.post('/api/inventory/stock-transfer/save-update',authenticateToken,express.json(),upload,stockTransferSaveUpdate );
 
app.post('/api/inventory/stock-outs',authenticateToken,express.json(),getInventoryStockOuts);  
app.post('/api/inventory/stock-transfers',authenticateToken,express.json(),getInventoryStockTransfers);
app.post('/api/inventory/stock/details',authenticateToken,express.json(),getInventoryStockDetails);

// end of inventory


// textile inventory
 
app.post('/api/textile/inventory/stock-items',authenticateToken,express.json(),getTextileStockItems); 
app.post('/api/textile/inventory/stock-out/save-update',authenticateToken,express.json(),upload,textileStockOutSaveUpdate ); 
app.post('/api/textile/inventory/stock-transfer/save-update',authenticateToken,express.json(),upload,textileStockTransferSaveUpdate );
 
app.post('/api/textile/inventory/stock-outs',authenticateToken,express.json(),getTextileInventoryStockOuts);  
app.post('/api/textile/inventory/stock-transfers',authenticateToken,express.json(),getTextileInventoryStockTransfers);
app.post('/api/textile/inventory/stock/details',authenticateToken,express.json(),getTextileInventoryStockDetails);


app.post('/api/textile/inventory/stock-in/save-update',authenticateToken,express.json(),upload,textileStockInSaveUpdate ); 
app.post('/api/textile/inventory/stock-ins',authenticateToken,express.json(),textileStockInGetList);  
app.post('/api/textile/inventory/stock-in',authenticateToken,express.json(),textileStockInGetDetails);  

app.post  ("/api/textile/stock/general-selection",  authenticateToken,express.json(), textileStock_GeneralSelection);
app.post  ("/api/textile/stock/specific-selection", authenticateToken,express.json(), textileStock_SpecificSelection);
 
// ── Order CRUD ────────────────────────────────────────────────
app.post  ("/api/textile/order/save",          authenticateToken,express.json(), textileOrder_Save);
app.post ("/api/textile/order/update-status", authenticateToken,express.json(), textileOrder_UpdateStatus);
app.post("/api/textile/order/delete",        authenticateToken,express.json(), textileOrder_Delete);
app.post("/api/textile/order/list",          authenticateToken,express.json(), textileOrder_GetList);
app.post("/api/textile/order/details",       authenticateToken,express.json(), textileOrder_GetByID);

app.post("/api/textile/delivery/list",       authenticateToken,express.json(), delivery_List);
app.post("/api/textile/delivery/detail",       authenticateToken,express.json(), delivery_Detail);
app.post("/api/textile/delivery/save",       authenticateToken,express.json(), delivery_Save);
app.post("/api/textile/delivery/update-status",       authenticateToken,express.json(), delivery_UpdateStatus);
app.post("/api/textile/delivery/available-inventory",       authenticateToken,express.json(), delivery_AvailableInventory);
app.post("/api/textile/inventory/summary",       authenticateToken,express.json(), textile_inventory_Summary);
app.post("/api/textile/inventory/list",       authenticateToken,express.json(), textile_inventory_List);
app.post("/api/textile/inventory/rolls",       authenticateToken,express.json(), textile_inventory_Rolls);
app.post("/api/textile/order-to-invoice",       authenticateToken,express.json(), convertOrderToInvoice);

app.post("/api/textile/order/aging",       authenticateToken,express.json(), textile_Order_Aging);
app.post("/api/textile/order/aging-details",       authenticateToken,express.json(), textile_Order_AgingDetails);
app.post("/api/textile/order/receive-payment",       authenticateToken,express.json(), textile_Order_ReceivedPayment);


// textile settings
app.post("/api/textile/settings",                          authenticateToken, express.json(), getTextileSettings);
app.post("/api/textile/settings/general-config/save",      authenticateToken, express.json(), saveTextileGeneralConfig);
app.post("/api/textile/settings/uom/save",                 authenticateToken, express.json(), saveTextileUOMSettings);
app.post("/api/textile/settings/currency/save",            authenticateToken, express.json(), saveTextileCurrency);
app.post("/api/textile/settings/currency/toggle",          authenticateToken, express.json(), toggleTextileCurrency);
app.post("/api/textile/settings/exchange-rate/save",       authenticateToken, express.json(), saveTextileExchangeRate);
app.post("/api/textile/settings/exchange-rate/delete",     authenticateToken, express.json(), deleteTextileExchangeRate);
app.post("/api/textile/settings/conversion-rule/save",     authenticateToken, express.json(), saveTextileConversionRule);
app.post("/api/textile/settings/conversion-rule/delete",   authenticateToken, express.json(), deleteTextileConversionRule);
// end of textile settings

// end of textile inventory



app.post('/api/overseas/manpower-requirement/save-update',authenticateToken,express.json(),upload,manpowerRequirementSaveUpdate ); 
app.post('/api/overseas/manpower-requirements',authenticateToken,express.json(),getManpowerRequirementsList);
app.post('/api/overseas/manpower-requirement',authenticateToken,express.json(),getManpowerRequirementsDetails);
app.post('/api/overseas/manpower-requirement/delete',authenticateToken,express.json(),manpowerRequirementDetailsDelete); 
app.post('/api/overseas/agent-assignment/save-update',authenticateToken,express.json(),upload,agentAssignmentSaveUpdate ); 
app.post('/api/overseas/assigned-agent/delete',authenticateToken,express.json(),assignedAgentDelete); 
app.post('/api/overseas/agents-list',authenticateToken,express.json(),getAgentsList);

app.post('/api/overseas/candidate/save-update',authenticateToken,express.json(),upload,candidateSaveUpdate ); 
app.post('/api/overseas/candidates-list',authenticateToken,express.json(),getCandidatesList);
app.post('/api/overseas/agent/manpower-requirements',authenticateToken,express.json(),getManpowerRequirementsByAgent);
app.post('/api/overseas/agent/assigned-trades',authenticateToken,express.json(),getAssignedAgentTrades);



app.post('/api/overseas/agent/save-update',authenticateToken,express.json(),upload,agentSaveUpdate ); 
app.post('/api/overseas/agent',authenticateToken,express.json(),getAgentDetails );
app.post('/api/overseas/agents',authenticateToken,express.json(),getAllAgentsList );
 
//end agent controller

app.post('/api/overseas/agency/save-update',authenticateToken,express.json(),upload,agencySaveUpdate ); 
app.post('/api/overseas/agency',authenticateToken,express.json(),getAgencyDetails );
app.post('/api/overseas/agencys',authenticateToken,express.json(),getAllAgencysList );
 
//end agency controller

// warehouse
app.post('/api/warehouse/save-update',authenticateToken,express.json(),upload,warehouseSaveUpdate ); 
app.post('/api/warehouse',authenticateToken,express.json(),getWarehouseDetails );
app.post('/api/warehouses',authenticateToken,express.json(),getWarehousesList );

// end of warehouse

app.post('/api/crm-lead/save-update',authenticateToken,express.json(),upload,crmLeadSaveUpdate ); 
app.post('/api/crm-lead',authenticateToken,express.json(),getCRMLeadDetails );
app.post('/api/crm-lead/activities',authenticateToken,express.json(),getCRMLeadActivities );

app.post('/api/crm-leads',authenticateToken,express.json(),getCRMLeadsList );
app.post('/api/crm-lead/change-status',authenticateToken,express.json(),upload,saveOrUpdateLeadStatusHistory ); 
app.post('/api/crm-lead/log-call/save-update',authenticateToken,express.json(),upload,leadCallLogSaveOrUpdate ); 
app.post('/api/crm-lead/note/save-update',authenticateToken,express.json(),upload,leadNoteSaveOrUpdate ); 
app.post('/api/crm-lead/schedule-meeting/save-update',authenticateToken,express.json(),upload,leadMeetingSaveOrUpdate ); 
app.post('/api/crm-lead/email/save-update',authenticateToken,express.json(),upload,CRMEmailSaveOrUpdate ); 

app.post('/api/crm-opportunity/save-update',authenticateToken,express.json(),upload,opportunitysaveUpdate ); 


app.post('/api/crm-opportunity',authenticateToken,express.json(),getCRMOpportunityDetails );
app.post('/api/crm-opportunities',authenticateToken,express.json(),getCRMOpportunity );


app.post('/api/crm-opportunity/change-status',authenticateToken,express.json(),upload,saveOrUpdateOpportunityStatusHistory ); 


app.post('/api/crm-account/save-update',authenticateToken,express.json(),upload,crmAccountSaveUpdate ); 
app.post('/api/crm-account',authenticateToken,express.json(),getCRMAccount );
app.post('/api/crm-accounts',authenticateToken,express.json(),getCRMAccount );


app.post('/api/crm-contact/save-update',authenticateToken,express.json(),upload,crmContactSaveUpdate ); 
app.post('/api/crm-contact',authenticateToken,express.json(),getCRMContact );
app.post('/api/crm-contacts',authenticateToken,express.json(),getCRMContact );






// end of crm-lead


// rfq
app.post('/api/rfq/save-update',authenticateToken,express.json(),upload,rfqSaveUpdate ); 
app.post('/api/rfq',authenticateToken,express.json(),getRFQDetails );
app.post('/api/rfqs',authenticateToken,express.json(),getRFQsList );
app.post('/api/rfq/pos',authenticateToken,express.json(),getRFQPOsList );
app.post('/api/rfq-item/delete',authenticateToken,express.json(),deleteRFQItem );
app.post('/api/rfq/change-status',authenticateToken,express.json(),rfqChangeStatus );
 



app.post('/api/grn/save-update',authenticateToken,express.json(),upload,grnSaveUpdate ); 
app.post('/api/grn',authenticateToken,express.json(),getGRNDetails );
app.post('/api/grn-items',authenticateToken,express.json(),getGRNItems );

app.post('/api/grns',authenticateToken,express.json(),getGRNsList );
app.post('/api/po/previous-grns',authenticateToken,express.json(),getPOPreviousGRns );

//end GRN controller
 

 

app.post('/api/quotation-save-update',authenticateToken,express.json(),upload,quotationSaveUpdate );
app.post('/api/quotations',authenticateToken,express.json(),getQuotationList );
app.post('/api/quotation',authenticateToken,express.json(),getQuotationDetails );
app.post('/api/quotation/documents',authenticateToken,express.json(),getQuotationDocuments );
app.post('/api/quotation/item/delete',authenticateToken,express.json(),deleteQuotationItem );
app.post('/api/quotation/status',authenticateToken,express.json(),getQuotationStatus );
app.post('/api/quotation/change/status',authenticateToken,express.json(),quotationChangeStatus );  
app.post('/api/quotation/send',authenticateToken,express.json(),upload,sendQuotation );

//end quotation controller

app.post('/api/employee-save-update',authenticateToken,express.json(),employeeUpload,employeeSaveUpdate );
app.post('/api/employee/bulk-import',authenticateToken,express.json(),employeeBulkImport );
app.post('/api/employee/transfer',authenticateToken,express.json(),employeeTransfer );
app.post('/api/employee/transfers',authenticateToken,express.json(),getEmployeeTransfers );
app.post('/api/outsourced-employee/save-update',authenticateToken,express.json(),employeeUpload,outsourcedEmployeeSaveUpdate );
app.post('/api/employee/outsourced',authenticateToken,express.json(),getOutsourcedEmployees );

app.post('/api/employee/revision/save-update',authenticateToken,express.json(),upload,employeeRevisionSaveUpdate );
app.post('/api/employee/revisions',authenticateToken,express.json(),getEmployeeRevisions );

app.post('/api/employees',authenticateToken,express.json(),getEmployeeList );
app.post('/api/employee',authenticateToken,express.json(),getEmployeeDetails );
app.post('/api/employee/documents',authenticateToken,express.json(),getEmployeeDocuments );
app.post('/api/employee/item/delete',authenticateToken,express.json(),deleteEmployeeItem );
app.post('/api/employee/status',authenticateToken,express.json(),getEmployeeStatus );
app.post('/api/employee/change/status',authenticateToken,express.json(),employeeChangeStatus );
app.post('/api/employee/leave/save-update',authenticateToken,express.json(),upload,employeeLeaveSaveUpdate);
app.post('/api/employee/leaves',authenticateToken,express.json(),getEmployeeLeavesList);
app.post('/api/employee/leave',authenticateToken,express.json(),getEmployeeLeaveDetails );
app.post('/api/employee/leave/types',authenticateToken,express.json(),getEmployeeLeaveTypes );
app.post('/api/employee/deduction/save-update',authenticateToken,express.json(),upload,employeeDeductionSaveUpdate );
app.post('/api/employee/one-time-allowance/save-update',authenticateToken,express.json(),upload,employeeOneTimeAllowanceSaveUpdate );
app.post('/api/employee/delete/document',authenticateToken,express.json(),employeeDeleteDocument );
app.post('/api/employee/delete/deduction-allowance',authenticateToken,express.json(),employeeDeleteDeductionOrAllowance );


app.post('/api/employee/payslips',authenticateToken,express.json(),employeePayslips );
app.post('/api/employee/deductions',authenticateToken,express.json(),employeeDeductions );
app.post('/api/employee/one-time-allowances',authenticateToken,express.json(),employeeOneTimeAllowances );
app.post('/api/employee/salary-adjustment/save-update',authenticateToken,express.json(),upload,employeeSalaryAdjustmentSaveUpdate );
app.post('/api/employee/salary-adjustments',authenticateToken,express.json(),getSalaryAdjustments );
app.post('/api/employee/salary-adjustment/schedule',authenticateToken,express.json(),getSalaryAdjustmentSchedule );
app.post('/api/employee/salary-adjustment/change-status',authenticateToken,express.json(),salaryAdjustmentChangeStatus );




app.post('/api/employee/exit-clearance/save-update',authenticateToken,express.json(),upload,employeeExitClearanceSaveUpdate);
app.post('/api/employee/exit-clearances',authenticateToken,express.json(),getEmployeeExitClearanceList);
app.post('/api/employee/exit-clearance',authenticateToken,express.json(),getEmployeeExitClearanceDetails );


app.post('/api/employee/report-absconding/save-update',authenticateToken,express.json(),upload,employeeReportAbscondingSaveUpdate);
app.post('/api/employee/report-abscondings',authenticateToken,express.json(),getEmployeeReportAbscondingList);
app.post('/api/employee/report-absconding',authenticateToken,express.json(),getEmployeeReportAbscondingDetails );
app.post('/api/employee/report-absconding/documents',authenticateToken,express.json(),getEmployeeReportAbscondingDocuments );



app.post('/api/attendance/save-update',authenticateToken,express.json(),upload,attendanceSaveUpdate );
app.post('/api/attendance/bulk-import',authenticateToken,express.json({ limit: '5mb' }),attendanceBulkImport );
app.post('/api/employee-attendance-master/save-update',authenticateToken,express.json(),upload,employeeAttendanceMasterSaveUpdate );
app.post('/api/employee/attendance-master',authenticateToken,express.json(),getAttendanceMasterList ); 
app.post('/api/employee/attendance',authenticateToken,express.json(),getAttendanceList ); 
app.post('/api/employee/payslip',authenticateToken,express.json(),getPaySlip ); 
app.post('/api/employee/attendance/report',authenticateToken,express.json(),getAttendanceReport ); 
app.post('/api/employee/project-wise/report',authenticateToken,express.json(),getEmployeeProjectWiseReport ); 



app.post('/api/attendance/shift/save-update',authenticateToken,express.json(),upload,shiftSaveUpdate );
app.post('/api/attendance/shift',authenticateToken,express.json(),getShiftDetails ); 
app.post('/api/attendance/shifts',authenticateToken,express.json(),getShiftsList ); 



//end employee controller

app.post('/api/payroll/salary-component/save-update',authenticateToken,express.json(),upload,salaryComponentSaveUpdate );
app.post('/api/payroll/salary-components',authenticateToken,express.json(),getSalaryComponentList );
app.post('/api/payroll/salary-component',authenticateToken,express.json(),getSalaryComponentDetails );

app.post('/api/payroll/salary-component/benefits/save-update',authenticateToken,express.json(),upload,salaryComponentBenefitSaveUpdate );
app.post('/api/payroll/salary-components/benefits',authenticateToken,express.json(),getSalaryComponentBenefitsList );
app.post('/api/payroll/salary-component/benefit',authenticateToken,express.json(),getSalaryComponentBenefitDetails );

app.post('/api/payroll/salary-component/deductions/save-update',authenticateToken,express.json(),upload,salaryComponentDeductionSaveUpdate );
app.post('/api/payroll/salary-components/deductions',authenticateToken,express.json(),getSalaryComponentDeductionsList );
app.post('/api/payroll/salary-components/deduction',authenticateToken,express.json(),getSalaryComponentDeductionDetails );

app.post('/api/payroll/summary',authenticateToken,express.json(),getPayrollSummary );
app.post('/api/payroll/preview',authenticateToken,express.json(),getPayrollPreview );
app.post('/api/payroll/employee',authenticateToken,express.json(),getPayrollEmployeeDetails );
app.post('/api/payroll/hold-salary',authenticateToken,express.json(),upload,holdEmployeeSalary );
app.post('/api/payroll/release-salary',authenticateToken,express.json(),upload,releaseEmployeeSalary );
app.post('/api/payroll/eos-save',authenticateToken,express.json(),upload,saveEmployeeEOS );
app.post('/api/payroll/release-eos',authenticateToken,express.json(),upload,releaseEmployeeEOS );



app.post('/api/payroll/accrual/preview',authenticateToken,express.json(),getPayrollAccrualPreview );
app.post('/api/payroll/history',authenticateToken,express.json(),getPayrollHistory );
 
app.post('/api/payroll/save',authenticateToken,express.json(),payrollSave );
app.post('/api/payroll/configuration/save-update',authenticateToken,express.json(),upload,payrollConfigurationSave );
app.post('/api/payroll/configuration',authenticateToken,express.json(),getPayrollConfiguration );

// start of finance 

app.post('/api/finance/configuration/save-update',authenticateToken,express.json(),upload,financeConfigurationSave );
app.post('/api/finance/configuration',authenticateToken,express.json(),getFinanceConfiguration );

app.post('/api/finance/period-locking/save-update',authenticateToken,express.json(),upload,financialPeriodLockSave );
app.post('/api/finance/period-locking',authenticateToken,express.json(),getfinancialPeriodLocks );


app.post('/api/coa/save-update',authenticateToken,express.json(),upload,coaSaveUpdate );
app.post('/api/coa/save-update/multiple',authenticateToken,express.json(),upload,coaSaveUpdateNew );
app.post('/api/coa/default-coa/save-update',authenticateToken,express.json(),upload,createDefaultCOASaveUpdate );


app.post('/api/chart-of-accounts/formated',authenticateToken,express.json(),getCOAListNew );

app.post('/api/chart-of-accounts',authenticateToken,express.json(),getCOAList ); 

app.post('/api/chart-of-account',authenticateToken,express.json(),getCOADetails );
app.post('/api/chart-of-account/delete',authenticateToken,express.json(),deleteCOAAccount );

app.post('/api/coa/account-types',authenticateToken,express.json(),getCOAAcountTypes );

app.post('/api/coa/allocation/save-update',authenticateToken,express.json(),upload,coaAllocationSaveUpdate );
app.post('/api/coa/allocations',authenticateToken,express.json(),upload,getCOAAllocations );
app.post('/api/coa/allocation',authenticateToken,express.json(),upload,getCOAAllocationDetails );



app.post('/api/finance/journal-entry/save-update',authenticateToken,express.json(),upload,journalEntrySaveUpdate );
app.post('/api/finance/journal-entries',authenticateToken,express.json(),getJournalEntrysList );
app.post('/api/finance/journal-entry',authenticateToken,express.json(),getJournalEntryDetails );
app.post('/api/finance/journal-ledger',authenticateToken,express.json(),getJournalLedgers );
app.post('/api/finance/trail-balance',authenticateToken,express.json(),getTrailBalance );
app.post('/api/finance/p-and-l',authenticateToken,express.json(),getProfitAndLoss );
app.post('/api/finance/balance-sheet',authenticateToken,express.json(),getBalanceSheet );

app.post('/api/finance/cost-center/report',authenticateToken,express.json(),getCostCenterReport );


app.post('/api/finance/aging',authenticateToken,express.json(),getCustomerInvoiceAging );


app.post('/api/finance/vat-returns/details',authenticateToken,express.json(),getVatReturnsDetails );
app.post('/api/finance/bank-transections',authenticateToken,express.json(),getBankTransections );
app.post('/api/finance/vat-settings/save-update',authenticateToken,express.json(),upload,vatSettingsSaveUpdate );
app.post('/api/finance/vat-settings',authenticateToken,express.json(),upload,getVatSettingsDetails );
app.post('/api/finance/vat-returns',authenticateToken,express.json(),upload,getVatReturns );
app.post('/api/finance/vat-generate-next-period',authenticateToken,express.json(),upload,vatGenerateNextPeriod );





app.post('/api/finance/credit-note/save-update',authenticateToken,express.json(),upload,creditNoteSaveUpdate );
app.post('/api/finance/credit-note/apply/invoice',authenticateToken,express.json(),upload,applycreditNoteOnInvoice );

app.post('/api/finance/credit-notes',authenticateToken,express.json(),getCreditNotesList );
app.post('/api/finance/credit-note',authenticateToken,express.json(),getCreditNoteDetails );

app.post('/api/finance/credit-note/applied/invoices',authenticateToken,express.json(),getAppliedCreditInvoicesList );
app.post('/api/finance/credit-note/delete-invoice',authenticateToken,express.json(),deleteAppliedInvoiceFromCreditNote );
// end of credit note



app.post('/api/finance/vendor-credit-note/save-update',authenticateToken,express.json(),upload,vendorCreditNoteSaveUpdate );
app.post('/api/finance/vendor-credit-note/apply/bill',authenticateToken,express.json(),upload,applyVendorCreditNoteOnInvoice );

app.post('/api/finance/vendor-credit-notes',authenticateToken,express.json(),getVendorCreditNotesList );
app.post('/api/finance/vendor-credit-note',authenticateToken,express.json(),getVendorCreditNoteDetails );

app.post('/api/finance/vendor-credit-note/applied/bills',authenticateToken,express.json(),getAppliedVendorCreditInvoicesList );
app.post('/api/finance/credit-note/delete-bill',authenticateToken,express.json(),deleteAppliedBillFromCreditNote );


// end of vendor credit note

app.post('/api/finance/expense/save-update',authenticateToken,express.json(),expenseUpload,expenseSaveUpdate );
app.post('/api/finance/expenses',authenticateToken,express.json(),getExpensesList );
app.post('/api/finance/expense',authenticateToken,express.json(),getExpenseDetails );
app.post('/api/finance/pettycash',authenticateToken,express.json(),getPettyCashDetails );
app.post('/api/finance/pettycash-expenses',authenticateToken,express.json(),getPettyCashExpensesList );


app.post('/api/finance/supplier-bill/save-update',authenticateToken,express.json(),upload,supplierBillSaveUpdate );
app.post('/api/finance/supplier-bills',authenticateToken,express.json(),getSupplierBillsList );
app.post('/api/finance/supplier-bill',authenticateToken,express.json(),getSupplierBillDetails );
// end of supplier bill


app.post('/api/finance/make-payment/save-update',authenticateToken,express.json(),upload,makePaymentSaveUpdate );
app.post('/api/finance/make-payments',authenticateToken,express.json(),getMakePaymentsList );
app.post('/api/finance/make-payment',authenticateToken,express.json(),getMakePaymentDetails );
// end of make payment




app.post('/api/finance/invoice/save-update',authenticateToken,express.json(),upload,invoiceSaveUpdate ); 
app.post('/api/finance/invoice/send',authenticateToken,express.json(),upload,sendInvoice );

app.post('/api/finance/invoices',authenticateToken,express.json(),getInvoicesList );
app.post('/api/finance/invoice',authenticateToken,express.json(),getInvoiceDetails );
app.post('/api/finance/customer/invoices',authenticateToken,express.json(),getCustomerInvoice );

app.post('/api/finance/tax-rate',authenticateToken,express.json(),getTaxRate );


// end of invoice


app.post('/api/finance/advance-invoice/save-update',authenticateToken,express.json(),upload,advanceInvoiceSaveUpdate ); 
app.post('/api/finance/advance-invoices',authenticateToken,express.json(),getAdvanceInvoicesList );
app.post('/api/finance/advance-invoice',authenticateToken,express.json(),getAdvanceInvoiceDetails );
app.post('/api/finance/customer/advance-invoices',authenticateToken,express.json(),getCustomerAdvanceInvoices );
app.post('/api/finance/advance-invoice/delete',authenticateToken,express.json(),deleteAppliedAdvanceInvoice );

// end of advance invoice

app.post('/api/finance/received-payment/save-update',authenticateToken,express.json(),upload,paymentSaveUpdate );
app.post('/api/finance/received-payments',authenticateToken,express.json(),getPaymentsList );
app.post('/api/finance/received-payment',authenticateToken,express.json(),getPaymentDetails ); 

app.post('/api/finance/invoice-orders',authenticateToken,express.json(),getOrdersForInvoice );



// end of received payment

app.post('/api/finance/additionalfield/save-update',authenticateToken,express.json(),upload,finAdditionalFieldSaveUpdate );
app.post('/api/finance/additionalfields',authenticateToken,express.json(),getFinAdditionalFieldsList );
app.post('/api/finance/additionalfield',authenticateToken,express.json(),getFinAdditionalFieldDetails );
// end of fin additional field





app.post('/api/finance/bank/save-update',authenticateToken,express.json(),upload,bankSaveUpdate );
app.post('/api/finance/banks',authenticateToken,express.json(),getBanksList );
app.post('/api/finance/bank',authenticateToken,express.json(),getBankDetails );
// end of bank

app.post('/api/finance/cost-center/save-update',authenticateToken,express.json(),upload,costCenterSaveUpdate );
app.post('/api/finance/cost-centers',authenticateToken,express.json(),getCostCentersList );
app.post('/api/finance/cost-center',authenticateToken,express.json(),getCostCenterDetails );
// end of costCenter

app.post('/api/finance/cost-center/type/save-update',authenticateToken,express.json(),upload,costCenterTypeSaveUpdate );
app.post('/api/finance/cost-center/types',authenticateToken,express.json(),getCostCenterTypesList );
app.post('/api/finance/cost-center/type',authenticateToken,express.json(),getCostCenterTypeDetails );

// end of costCenter type

// dashbaord

app.post('/api/dashboard/p-and-l',authenticateToken,express.json(),getProfitAndLossDashboard ); 
app.post('/api/dashboard/aging',authenticateToken,express.json(),getAgingDashboard ); 
app.post('/api/dashboard/employees',authenticateToken,express.json(),getEmployeesByJoiningDate ); 
app.post('/api/dashboard/payroll',authenticateToken,express.json(),getPayrollByMonth ); 
app.post('/api/dashboard/purchase-contract',authenticateToken,express.json(),getPurchaseContractByMonth ); 
app.post('/api/dashboard/purchase-order',authenticateToken,express.json(),getPurchaseOrderByMonth ); 






// user roles

app.post('/api/users/save-update',authenticateToken,express.json(),upload,userCreation );


app.post('/api/role/transection-access-setup/save-update',authenticateToken,express.json(),upload,transactionAccessSaveOrUpdate );
app.post('/api/role/transection-access-setups',authenticateToken,express.json(),getTransectionAccesssList );
app.post('/api/role/transection-access-setup',authenticateToken,express.json(),getTransectionAccessDetails );
app.post('/api/role/transection-accesses',authenticateToken,express.json(),getAllTransectionAccessWithPermissions );


app.post('/api/role/save-update',authenticateToken,express.json(),upload,roleSaveOrUpdate );
app.post('/api/role/assign-to-user',authenticateToken,express.json(),upload,assignRoleToUser );
app.post('/api/user/config-module-menu',authenticateToken,express.json(),upload,setUserModuleMenuConfig );


app.post('/api/role',authenticateToken,express.json(),getRoleDetails );
app.post('/api/roles',authenticateToken,express.json(),getRolesList );
app.post('/api/role/users-roles',authenticateToken,express.json(),getUsersRolesList );
app.post('/api/role/users-permissions',authenticateToken,express.json(),getUserPermissions );
app.post('/api/role/user-mobile-menus',authenticateToken,express.json(),getUserMobileMenus );
app.post('/api/role/user-mobile-menus/save',authenticateToken,express.json(),saveUserMobileMenus );


app.post('/api/license/save-update',authenticateToken,express.json(),documentUpload,licenseSaveUpdate );
app.post('/api/licenses',authenticateToken,express.json(),getLicensesList );
app.post('/api/license',authenticateToken,express.json(),getLicenseDetails );
app.post('/api/license/delete-document',authenticateToken,express.json(),deleteLicenseDocument );
app.post('/api/license/summary',authenticateToken,express.json(),getLicenseSummary );


// end of license

app.post('/api/visa/save-update',authenticateToken,express.json(),documentUpload,visaSaveUpdate );
app.post('/api/visas',authenticateToken,express.json(),getVisasList );
app.post('/api/visa',authenticateToken,express.json(),getVisaDetails );
app.post('/api/visa/delete-document',authenticateToken,express.json(),deleteVisaDocument );
app.post('/api/visa/summary',authenticateToken,express.json(),getVisaSummary );

// end of visas

app.post('/api/land/save-update',authenticateToken,express.json(),documentUpload,landSaveUpdate );
app.post('/api/lands',authenticateToken,express.json(),getLandsList );

app.post('/api/land/dev-feasibility/save-update',authenticateToken,express.json(),documentUpload,landDevFeasibilitySave );
app.post('/api/land/dev-feasibility',authenticateToken,express.json(),landDevFeasibilityGet );
app.post('/api/land/dev-feasibilities',authenticateToken,express.json(),landDevFeasibilityList );

app.get('/api/dubai/dld-buildings',authenticateToken,getDldBuildings );
app.get('/api/dubai/dld-transactions',authenticateToken,getDldTransactions );
app.get('/api/dubai/dld-transaction-groups',authenticateToken,getDldTransactionGroups );
app.get('/api/dubai/dld-transaction-procedures',authenticateToken,getDldTransactionProcedures );


  
app.post('/api/laundry/order/save-update',authenticateToken,express.json(),upload,laundryOrderSaveUpdate ); 
app.post('/api/laundry/order/change-status',authenticateToken,express.json(),upload,laundryChangeOrderStatus ); 

app.post('/api/laundry/orders',authenticateToken,express.json(),getLaundryOrders );
app.post('/api/laundry/order',authenticateToken,express.json(),getLaundryOrders );
app.post('/api/laundry/order-details',authenticateToken,express.json(),getLaundryOrderDetails );

app.post('/api/laundry/order-items',authenticateToken,express.json(),getLaundryOrderItems );
app.post('/api/laundry/customer-details',authenticateToken,express.json(),getLaundryCustomerDetails );
app.post('/api/laundry/order/delete-item',authenticateToken,express.json(),deleteOrderItem );

// end of laundry module


  
app.post('/api/retail/order/save-update',authenticateToken,express.json(),upload,retailOrderSaveUpdate ); 
app.post('/api/retail/order/change-status',authenticateToken,express.json(),upload,retailChangeOrderStatus ); 

app.post('/api/retail/orders',authenticateToken,express.json(),getRetailOrders );
app.post('/api/retail/order',authenticateToken,express.json(),getRetailOrders );
app.post('/api/retail/order-details',authenticateToken,express.json(),getRetailOrderDetails );

app.post('/api/retail/order-items',authenticateToken,express.json(),getRetailOrderItems );
app.post('/api/retail/customer-details',authenticateToken,express.json(),getRetailCustomerDetails );
app.post('/api/retail/order/delete-item',authenticateToken,express.json(),deleteOrderItem );

// end of retail

// ── Mazdoor module ──────────────────────────────────────────────────────
// All Mazdoor endpoints — internal-staff admin screens AND the self-service
// Agency/Agent portal alike — run under the standard internal JWT
// (authenticateToken) now. Portal login (see portalController.js) registers
// Agency/Agent principals as regular Users-table rows and issues the same
// kind of token internal staff get, so there's no separate portal auth
// scheme anymore. Handlers that portal users can reach (mpr-decision,
// sub-mpr/decision) verify req.authUser.agencyId/agentId themselves so one
// agency/agent can't act on another's requests. Only signup and login stay
// public — no session exists yet at that point.

// start of Salon — owner/cashier screens (screen + owner checks in controllers/salon/_shared.js)
app.post('/api/salon/state',authenticateToken,express.json(),getSalonState );
app.post('/api/salon/month',authenticateToken,express.json(),getSalonMonth );
app.post('/api/salon/settings/save',authenticateToken,express.json(),saveSalonSettings );
app.post('/api/salon/setup/initialize',authenticateToken,express.json(),initializeSalon );
app.post('/api/salon/staff/save',authenticateToken,express.json(),salonSaveStaff );
app.post('/api/salon/rule/save',authenticateToken,express.json(),salonSaveRule );
app.post('/api/salon/service/save',authenticateToken,express.json(),salonSaveService );
app.post('/api/salon/product/save',authenticateToken,express.json(),salonSaveProduct );
app.post('/api/salon/customer',authenticateToken,express.json(),salonGetCustomer );
app.post('/api/salon/bill/save',authenticateToken,express.json(),salonSaveBill );
app.post('/api/salon/bills/sync',authenticateToken,express.json(),salonSyncBills );
app.post('/api/salon/bills',authenticateToken,express.json(),salonListBills );
app.post('/api/salon/bill/edit',authenticateToken,express.json(),salonEditBill );
app.post('/api/salon/bill/cancel',authenticateToken,express.json(),salonCancelBill );
app.post('/api/salon/adjustment/save',authenticateToken,express.json(),salonSaveAdjustment );
app.post('/api/salon/adjustment/delete',authenticateToken,express.json(),salonDeleteAdjustment );
app.post('/api/salon/expense/save',authenticateToken,express.json(),salonSaveExpense );
app.post('/api/salon/expense/delete',authenticateToken,express.json(),salonDeleteExpense );
app.post('/api/salon/closing/expected',authenticateToken,express.json(),salonClosingExpected );
app.post('/api/salon/closing/close',authenticateToken,express.json(),salonCloseDay );
app.post('/api/salon/closing/reopen',authenticateToken,express.json(),salonReopenDay );
app.post('/api/salon/payouts',authenticateToken,express.json(),salonListPayouts );
app.post('/api/salon/payout/mark-paid',authenticateToken,express.json(),salonMarkPayoutPaid );
app.post('/api/salon/payout/undo',authenticateToken,express.json(),salonUndoPayout );
app.post('/api/salon/dashboard',authenticateToken,express.json(),salonDashboard );
app.post('/api/salon/reports/barbers',authenticateToken,express.json(),salonReportBarbers );
app.post('/api/salon/reports/services',authenticateToken,express.json(),salonReportServices );
app.post('/api/salon/reports/profit-loss',authenticateToken,express.json(),salonReportProfitLoss );
app.post('/api/salon/reports/audit-log',authenticateToken,express.json(),salonReportAuditLog );
// Salon barber app (/salon-barber) — public login, then barber-only token
app.post('/api/salon-barber/login',express.json(),salonBarberLogin );
app.post('/api/salon-barber/home',salonAuthenticateBarber,express.json(),salonBarberHome );
// end of Salon

app.post('/api/mazdoor/agency/save-update',authenticateToken,express.json(),mazdoorUpload,mazdoorAgencySaveUpdate );
app.post('/api/mazdoor/agencies',authenticateToken,express.json(),getMazdoorAgenciesList );
app.post('/api/mazdoor/agencies/for-assignment',authenticateToken,express.json(),getAgenciesForAssignment );
app.post('/api/mazdoor/agency',authenticateToken,express.json(),getMazdoorAgencyDetails );
app.post('/api/mazdoor/agency/mpr-decision',authenticateToken,express.json(),agencyAcceptDeclineMpr );
app.post('/api/mazdoor/agency/grant-portal-access',authenticateToken,express.json(),grantAgencyPortalAccess );

app.post('/api/mazdoor/agent/save-update',authenticateToken,express.json(),mazdoorUpload,mazdoorAgentSaveUpdate );
app.post('/api/mazdoor/agents',authenticateToken,express.json(),getMazdoorAgentsList );
app.post('/api/mazdoor/agents/for-assignment',authenticateToken,express.json(),getAgentsForAssignment );
app.post('/api/mazdoor/agent',authenticateToken,express.json(),getMazdoorAgentDetails );
app.post('/api/mazdoor/agent/grant-portal-access',authenticateToken,express.json(),grantAgentPortalAccess );
app.post('/api/mazdoor/sub-mpr/decision',authenticateToken,express.json(),subMprAcceptDecline );

app.post('/api/mazdoor/manpower-request/save-update',authenticateToken,express.json(),mazdoorUpload,manpowerRequestSaveUpdate );
app.post('/api/mazdoor/manpower-requests',authenticateToken,express.json(),getManpowerRequestsList );
app.post('/api/mazdoor/manpower-requests/for-agency',authenticateToken,express.json(),getManpowerRequestsForAgency );
app.post('/api/mazdoor/manpower-request',authenticateToken,express.json(),getManpowerRequestDetails );
app.post('/api/mazdoor/manpower-request/delete',authenticateToken,express.json(),deleteManpowerRequest );

app.post('/api/mazdoor/agent-trade-assignment/save-update',authenticateToken,express.json(),mazdoorUpload,agentTradeAssignmentSaveUpdate );
app.post('/api/mazdoor/agent-trade-assignments',authenticateToken,express.json(),getMazdoorAgentTradeAssignments );
app.post('/api/mazdoor/agent-trade-assignment/delete',authenticateToken,express.json(),deleteAgentTradeAssignment );
app.post('/api/mazdoor/sub-mpr/generate',authenticateToken,express.json(),subMprGenerate );
app.post('/api/mazdoor/agent/sub-mprs',authenticateToken,express.json(),getAgentSubMprs );
app.post('/api/mazdoor/sub-mprs/for-request',authenticateToken,express.json(),getSubMprsForRequest );

app.post('/api/mazdoor/candidate/save-update',authenticateToken,express.json(),mazdoorUpload,mazdoorCandidateSaveUpdate );
app.post('/api/mazdoor/candidates',authenticateToken,express.json(),getMazdoorCandidatesList );
app.post('/api/mazdoor/candidate/delete',authenticateToken,express.json(),deleteMazdoorCandidate );
app.post('/api/mazdoor/candidate/stage-update',authenticateToken,express.json(),mazdoorUpload,candidateStageUpdate );
app.post('/api/mazdoor/onboarding-trades',authenticateToken,express.json(),getOnboardingTrades );
app.post('/api/mazdoor/onboarding-screen-info',authenticateToken,express.json(),getOnboardingScreenInfo );
app.post('/api/mazdoor/onboarding-screens',authenticateToken,express.json(),getOnboardingScreensList );
app.post('/api/mazdoor/onboarding-stats',authenticateToken,express.json(),getOnboardingStats );
app.post('/api/mazdoor/onboarding-screen/save-update',authenticateToken,express.json(),onboardingScreenSaveUpdate );

app.post('/api/mazdoor/interview-schedule/save-update',authenticateToken,express.json(),interviewScheduleSaveUpdate );
app.post('/api/mazdoor/interview-schedule',authenticateToken,express.json(),getInterviewSchedule );

app.post('/api/mazdoor/portal/signup',express.json(),mazdoorUpload,portalSignup );
app.post('/api/mazdoor/portal/login',express.json(),portalLogin );
app.post('/api/mazdoor/portal/profile',authenticateToken,express.json(),getPortalProfile );
app.post('/api/mazdoor/portal/profile/update',authenticateToken,express.json(),updatePortalProfile );
app.post('/api/mazdoor/portal/change-password',authenticateToken,express.json(),changePortalPassword );
app.post('/api/mazdoor/portal/agent/create',authenticateToken,express.json(),portalAgentCreate );
app.post('/api/mazdoor/portal/agent/resend-credentials',authenticateToken,express.json(),portalAgentResendCredentials );
app.post('/api/mazdoor/portal/agent/update',authenticateToken,express.json(),portalAgentUpdate );

// end of Mazdoor module

// biometric attendance

// const attendanceRouter = express.Router();

app.post('/api/attendance/biometric/enroll',authenticateToken,enroll );   
app.post('/api/attendance/biometric/check-in', authenticateToken, checkIn);
app.post('/api/attendance/biometric/warmup', authenticateToken, warmup);
// app.post('/api/biometric/check-in',authenticateToken,express.json(),upload,checkIn ); 

app.post('/api/attendance/dashboard/summary',authenticateToken,express.json(), getAttendanceSummary);
app.post('/api/attendance/enrolled-employees',authenticateToken,express.json(), getAttendanceEnrolledEmployees);
app.post('/api/attendance/pending-enrolled-employees',authenticateToken,express.json(), getAttendancePendingEnrollmentEmployees);
app.post('/api/attendance/status-wise-details',authenticateToken,express.json(), getAttendanceStatusWiseDetails);
app.post('/api/attendance/employee-timeline',authenticateToken,express.json(), getAttendanceEmployeeTimeline);


app.post('/api/attendance/fingerprint/enroll', authenticateToken, saveFingerprintTemplate);
app.post('/api/attendance/fingerprint/get-by-employee', authenticateToken, getEmployeeFingers);
app.post('/api/attendance/fingerprint/delete', authenticateToken, deleteFinger);
app.post('/api/attendance/fingerprint/delete-all', authenticateToken, deleteAllFingers);
app.post('/api/attendance/fingerprint/get-all', authenticateToken, getAllFingerprintTemplates);
app.post('/api/attendance/fingerprint/log-punch', authenticateToken, logFingerprintPunch);
app.post('/api/attendance/fingerprint/pending-enrollments', authenticateToken, getPendingFingerprintEnrollments);
    

app.post('/api/attendance/summary', authenticateToken, getAttendanceLogSummary);
app.post('/api/attendance/list', authenticateToken, getAttendanceListView);
app.post('/api/attendance/employee-logs', authenticateToken, getEmployeeLogs);
app.post('/api/attendance/project-matrix', authenticateToken, getProjectMatrix);
app.post('/api/attendance/employee-matrix', authenticateToken, getEmployeeMatrix);
app.post('/api/attendance/regularize', authenticateToken, regularizeAttendance);

// Hikvision device push. Public: the device cannot send a JWT, so it is protected
// by the long random token in the URL + device serial check in usp_Hik_IngestEvent.
app.post('/api/hik/events/:token', hikUpload, hikReceiveEvent);

// Machine (Hikvision) attendance report
app.post('/api/attendance/machine/summary', authenticateToken, getMachineAttendanceSummary);
app.post('/api/attendance/machine/daily', authenticateToken, getMachineAttendanceDaily);
app.post('/api/attendance/machine/punches', authenticateToken, getMachineAttendancePunches);
app.post('/api/attendance/machine/devices', authenticateToken, getMachineAttendanceDevices);
app.post('/api/attendance/machine/employee-search', authenticateToken, searchMachineLinkEmployees);
app.post('/api/attendance/machine/link-employee', authenticateToken, linkMachineEmployee);

// Attendance Timesheet (manual + app + machine, regularize, apply to payroll with approval)
app.post('/api/attendance/timesheet', authenticateToken, express.json(), getTimesheet);
app.post('/api/attendance/timesheet/regularize', authenticateToken, express.json(), saveRegularization);
app.post('/api/attendance/timesheet/regularization-history', authenticateToken, express.json(), getRegularizationHistory);
app.post('/api/attendance/timesheet/submit', authenticateToken, express.json({ limit: '5mb' }), submitTimesheet);
app.post('/api/attendance/timesheet/batches', authenticateToken, express.json(), getTimesheetBatches);
app.post('/api/attendance/timesheet/batch-lines', authenticateToken, express.json(), getTimesheetBatchLines);
app.post('/api/attendance/timesheet/batch-action', authenticateToken, express.json(), timesheetBatchAction);
app.post('/api/attendance/timesheet/batch-apply', authenticateToken, express.json(), timesheetBatchApply);

// Dashboard > Pending Approvals (all types, all organizations of the user)
app.post('/api/approvals/pending', authenticateToken, express.json(), getPendingApprovals);
app.post('/api/approvals/action', authenticateToken, express.json(), approvalAction);
app.post('/api/hik/events-new/:token', hikUpload, hikReceiveEvent);


 
const port = process.env.PORT || 3000;

const server = http.createServer(app);

// Create a single Socket.IO server
const io = new Server(server, { cors: { origin: "*" } });
initSocketServer(io);

// app.listen(port,()=>{
//     console.log('server has started');
// })

server.listen(port, () => {
    console.log(`Server running on port ${port}`);
});


// const server =  app.listen(3000, "0.0.0.0", () => {
//   console.log("Server running on port 3000");
// });
 
// server.setTimeout(60000, () => {
//     console.log('Request timed out after 60 seconds');
// });


// Graceful shutdown
process.on('SIGINT', () => {
    console.log('Shutting down gracefully...');
    server.close(() => {
        console.log('Closed all connections');
        process.exit(0);
    });
});


// "email-worker": "node workers/emailWorker.js"
