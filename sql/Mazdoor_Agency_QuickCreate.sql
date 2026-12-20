-- Mazdoor: quick agency creation (Requester enters only Name, Type, Country,
-- Email, Phone; the agency completes the rest itself from the portal).
--
-- 1. LicenseNumber and ContactPerson become optional (NULL).
-- 2. UQ_MazdoorAgency_License is rebuilt as a FILTERED unique index — a plain
--    unique index allows only ONE NULL per tenant, so the second agency
--    created without a license would fail. Duplicate licenses are still
--    blocked once one is actually entered.
-- 3. usp_Mazdoor_Agency_SaveUpdate: @LicenseNumber/@ContactPerson optional,
--    blanks stored as NULL, duplicate-license check skipped when no license.
--
-- Safe to re-run.

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1 + 2 ---------------------------------------------------------------------
IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_MazdoorAgency_License' AND object_id = OBJECT_ID('dbo.MazdoorAgency'))
    DROP INDEX [UQ_MazdoorAgency_License] ON [dbo].[MazdoorAgency];
GO

ALTER TABLE [dbo].[MazdoorAgency] ALTER COLUMN [LicenseNumber] NVARCHAR(100) NULL;
ALTER TABLE [dbo].[MazdoorAgency] ALTER COLUMN [ContactPerson] NVARCHAR(150) NULL;
GO

-- Existing rows saved with an empty-string license would collide with each
-- other under the new index the same way NULLs would have.
UPDATE [dbo].[MazdoorAgency] SET [LicenseNumber] = NULL WHERE LTRIM(RTRIM([LicenseNumber])) = '';
UPDATE [dbo].[MazdoorAgency] SET [ContactPerson] = NULL WHERE LTRIM(RTRIM([ContactPerson])) = '';
GO

CREATE UNIQUE NONCLUSTERED INDEX [UQ_MazdoorAgency_License]
    ON [dbo].[MazdoorAgency]([TenantID] ASC, [LicenseNumber] ASC)
    WHERE [LicenseNumber] IS NOT NULL AND [IsDeleted] = 0;
GO

-- 3 -------------------------------------------------------------------------
-- Upserts by @ID2 (empty/NULL = create). Used by the internal-admin
-- AgencyCreation.jsx screen, the Manpower Request "Add New Agency" quick
-- dialog, the public AgencySignup.jsx portal screen and the agency's own
-- portal profile page — @IsPortalSignup distinguishes self-registrations:
-- they always start StatusId='Pending'; admin-created agencies start 'Active'.
CREATE OR ALTER PROCEDURE [dbo].[usp_Mazdoor_Agency_SaveUpdate]
    @ID2                     NVARCHAR(65)   = NULL,
    @TenantID                NVARCHAR(65),
    @OrganizationID          NVARCHAR(65)   = NULL,
    @AgencyName              NVARCHAR(200),
    @AgencyType              NVARCHAR(50)   = NULL,
    @LicenseNumber           NVARCHAR(100)  = NULL,
    @CountryOfRegistration   NVARCHAR(100)  = NULL,
    @YearEstablished         NVARCHAR(4)    = NULL,
    @WebsiteUrl              NVARCHAR(255)  = NULL,
    @ContactPerson           NVARCHAR(150)  = NULL,
    @Designation             NVARCHAR(100)  = NULL,
    @Email                   NVARCHAR(150),
    @Phone                   NVARCHAR(30),
    @Whatsapp                NVARCHAR(30)   = NULL,
    @Address                 NVARCHAR(500)  = NULL,
    @City                    NVARCHAR(100)  = NULL,
    @State                   NVARCHAR(100)  = NULL,
    @CountriesOfExpertise    NVARCHAR(MAX)  = NULL,   -- JSON array
    @TradesSpecialization    NVARCHAR(MAX)  = NULL,   -- JSON array
    @MonthlyCapacity         NVARCHAR(20)   = NULL,
    @Languages               NVARCHAR(MAX)  = NULL,   -- JSON array
    @Notes                   NVARCHAR(MAX)  = NULL,
    @IsPortalSignup          BIT            = 0,
    @CreatedBy               NVARCHAR(100)  = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SET @ID2           = NULLIF(LTRIM(RTRIM(@ID2)), '');
    SET @LicenseNumber = NULLIF(LTRIM(RTRIM(@LicenseNumber)), '');
    SET @ContactPerson = NULLIF(LTRIM(RTRIM(@ContactPerson)), '');

    IF @LicenseNumber IS NOT NULL
       AND EXISTS (SELECT 1 FROM [dbo].[MazdoorAgency]
                   WHERE [LicenseNumber] = @LicenseNumber AND [TenantID] = @TenantID
                     AND [IsDeleted] = 0 AND [ID2] <> ISNULL(@ID2, ''))
    BEGIN
        RAISERROR('An agency with this license number already exists.', 16, 1);
        RETURN;
    END

    DECLARE @StatusId NVARCHAR(20) = CASE WHEN @IsPortalSignup = 1 THEN 'Pending' ELSE 'Active' END;

    IF @ID2 IS NULL
    BEGIN
        SET @ID2 = CONVERT(NVARCHAR(65), NEWID());

        INSERT INTO [dbo].[MazdoorAgency]
            ([ID2], [TenantID], [OrganizationID], [AgencyName], [AgencyType], [LicenseNumber], [CountryOfRegistration],
             [YearEstablished], [WebsiteUrl], [ContactPerson], [Designation], [Email], [Phone], [Whatsapp],
             [Address], [City], [State], [CountriesOfExpertise], [TradesSpecialization], [MonthlyCapacity],
             [Languages], [Notes], [StatusId], [CreatedBy])
        VALUES
            (@ID2, @TenantID, @OrganizationID, @AgencyName, @AgencyType, @LicenseNumber, @CountryOfRegistration,
             @YearEstablished, @WebsiteUrl, @ContactPerson, @Designation, @Email, @Phone, @Whatsapp,
             @Address, @City, @State, @CountriesOfExpertise, @TradesSpecialization, @MonthlyCapacity,
             @Languages, @Notes, @StatusId, @CreatedBy);
    END
    ELSE
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM [dbo].[MazdoorAgency] WHERE [ID2] = @ID2 AND [TenantID] = @TenantID AND [IsDeleted] = 0)
        BEGIN
            RAISERROR('Agency not found.', 16, 1);
            RETURN;
        END

        -- Update keeps the row's real status (not the create-time default
        -- computed above).
        SELECT @StatusId = [StatusId] FROM [dbo].[MazdoorAgency] WHERE [ID2] = @ID2 AND [TenantID] = @TenantID;

        UPDATE [dbo].[MazdoorAgency]
        SET
            [OrganizationID]         = @OrganizationID,
            [AgencyName]             = @AgencyName,
            [AgencyType]             = @AgencyType,
            [LicenseNumber]          = @LicenseNumber,
            [CountryOfRegistration]  = @CountryOfRegistration,
            [YearEstablished]        = @YearEstablished,
            [WebsiteUrl]             = @WebsiteUrl,
            [ContactPerson]          = @ContactPerson,
            [Designation]            = @Designation,
            [Email]                  = @Email,
            [Phone]                  = @Phone,
            [Whatsapp]               = @Whatsapp,
            [Address]                = @Address,
            [City]                   = @City,
            [State]                  = @State,
            [CountriesOfExpertise]   = @CountriesOfExpertise,
            [TradesSpecialization]   = @TradesSpecialization,
            [MonthlyCapacity]        = @MonthlyCapacity,
            [Languages]              = @Languages,
            [Notes]                  = @Notes,
            [UpdatedBy]              = @CreatedBy,
            [UpdatedAt]              = GETDATE()
        WHERE [ID2] = @ID2 AND [TenantID] = @TenantID;
    END

    SELECT @ID2 AS [ID2], @StatusId AS [StatusId], 'Agency saved successfully' AS [Message];
END
GO
