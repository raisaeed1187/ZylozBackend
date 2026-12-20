-- Mazdoor: remember which Agency created an Agent (agency portal "Add Agent").
-- Used by the agency portal's Agents page ("My Agents" filter) and to allow an
-- agency to edit / resend credentials only for agents it created.
-- Agents created by the Requester (admin screen) keep NULL.
--
-- Safe to run more than once.
--
-- RUN IT IN THE DATABASE THE AGENCY PORTAL USES — i.e. the database of the
-- Requester (company) that added the agency. Select that database in SSMS
-- first (there is deliberately no USE line). If you have several company
-- databases with Mazdoor, run it in each one.

PRINT 'Running in database: ' + DB_NAME();
GO

IF COL_LENGTH('dbo.MazdoorAgent', 'CreatedByAgencyID') IS NULL
BEGIN
    ALTER TABLE [dbo].[MazdoorAgent] ADD [CreatedByAgencyID] NVARCHAR(65) NULL;
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_MazdoorAgent_CreatedByAgency' AND object_id = OBJECT_ID('dbo.MazdoorAgent'))
BEGIN
    CREATE INDEX IX_MazdoorAgent_CreatedByAgency ON [dbo].[MazdoorAgent] ([CreatedByAgencyID]) WHERE [CreatedByAgencyID] IS NOT NULL;
END
GO

-- Backfill agents agencies already created: their CreatedBy holds the
-- agency's portal login name (UserName or Email of a Users row with an AgencyId).
UPDATE a
SET a.[CreatedByAgencyID] = u.[AgencyId]
FROM [dbo].[MazdoorAgent] a
CROSS APPLY (
    SELECT TOP 1 usr.[AgencyId]
    FROM [dbo].[Users] usr
    WHERE usr.[AgencyId] IS NOT NULL
      AND usr.[AgencyId] <> ''
      AND (usr.[UserName] = a.[CreatedBy] OR usr.[Email] = a.[CreatedBy])
) u
WHERE a.[CreatedByAgencyID] IS NULL
  AND a.[CreatedBy] IS NOT NULL;
GO

-- Check: agents per creating agency
SELECT a.[CreatedByAgencyID], ag.[AgencyName], COUNT(1) AS Agents
FROM [dbo].[MazdoorAgent] a
LEFT JOIN [dbo].[MazdoorAgency] ag ON ag.[ID2] = a.[CreatedByAgencyID]
WHERE a.[IsDeleted] = 0
GROUP BY a.[CreatedByAgencyID], ag.[AgencyName];
GO
