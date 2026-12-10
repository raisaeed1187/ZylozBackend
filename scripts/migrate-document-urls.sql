/* =====================================================================
   Phase 2, step 8: rewrite stored Azure Blob document URLs to the new host.

   Run ONCE PER DATABASE (Allbiz, then HIK_Attendance), as a db_owner login.

     1. Fill in @OldPrefix and @NewPrefix below.
     2. pm2 stop allbiz-backend       (the script briefly locks tables)
     3. Run with @Apply = 0  -> dry run: reports what would change, changes nothing.
     4. Check the report, then run with @Apply = 1 to commit.
     5. pm2 start allbiz-backend

   Why row-level security is switched off: the tenant security policy hides
   other tenants' rows from this session, so a plain UPDATE would skip them.
   The policies are turned OFF and back ON inside the same transaction, so
   they are never left off, even if anything fails (XACT_ABORT rolls back).

   Every text column of every user table is checked, so nothing depends on
   knowing which columns hold URLs. URLs are replaced wherever they appear
   inside a value, not only at the start.
   ===================================================================== */
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @OldPrefix nvarchar(400) = N'https://zylozstorage.blob.core.windows.net/documents/';
DECLARE @NewPrefix nvarchar(400) = N'https://allbiz-backend.allbiz.ae/documents/';
DECLARE @Apply     bit           = 0;   -- 0 = dry run (rolled back), 1 = commit

IF @OldPrefix LIKE N'%<%' OR @NewPrefix LIKE N'%<%'
    THROW 50001, N'Fill in @OldPrefix and @NewPrefix first.', 1;
IF RIGHT(@OldPrefix, 1) <> N'/' OR RIGHT(@NewPrefix, 1) <> N'/'
    THROW 50002, N'@OldPrefix and @NewPrefix must both end with /', 1;

DECLARE @AnyAzure nvarchar(100) = N'%blob.core.windows.net%';
DECLARE @OldLike  nvarchar(410) = N'%' + @OldPrefix + N'%';

-- Table variables keep their rows after ROLLBACK, so the dry-run report survives.
DECLARE @cols TABLE (
    Id          int IDENTITY PRIMARY KEY,
    SchemaName  sysname,
    TableName   sysname,
    ColumnName  sysname,
    AnyAzure    int NULL,   -- rows mentioning any Azure blob URL
    ToRewrite   int NULL,   -- rows containing @OldPrefix
    LeftAfter   int NULL    -- rows still containing @OldPrefix afterwards
);
DECLARE @policies TABLE (Name nvarchar(300));

INSERT @cols (SchemaName, TableName, ColumnName)
SELECT s.name, t.name, c.name
FROM sys.columns c
JOIN sys.tables  t  ON t.object_id = c.object_id
JOIN sys.schemas s  ON s.schema_id = t.schema_id
JOIN sys.types   ty ON ty.user_type_id = c.user_type_id
WHERE t.is_ms_shipped = 0
  AND t.temporal_type <> 1                 -- history tables cannot be updated
  AND c.is_computed = 0
  AND ty.name IN (N'varchar', N'nvarchar', N'char', N'nchar', N'text', N'ntext')
  AND (c.max_length = -1 OR c.max_length >= 40);   -- too short to hold a URL otherwise

DECLARE @i int = 1, @n int, @full nvarchar(600), @col nvarchar(300),
        @q nvarchar(max), @any int, @match int, @left int, @stmt nvarchar(max);
SELECT @n = COUNT(*) FROM @cols;

BEGIN TRAN;

    -- 1. Row-level security off (inside the transaction)
    INSERT @policies
    SELECT QUOTENAME(SCHEMA_NAME(schema_id)) + N'.' + QUOTENAME(name)
    FROM sys.security_policies WHERE is_enabled = 1;

    SET @stmt = N'';
    SELECT @stmt += N'ALTER SECURITY POLICY ' + Name + N' WITH (STATE = OFF);' FROM @policies;
    IF @stmt <> N'' EXEC (@stmt);

    -- 2. Count, and rewrite when @Apply = 1
    WHILE @i <= @n
    BEGIN
        SELECT @full = QUOTENAME(SchemaName) + N'.' + QUOTENAME(TableName),
               @col  = QUOTENAME(ColumnName)
        FROM @cols WHERE Id = @i;

        SET @q = N'SELECT @any = COUNT(*),
                          @match = ISNULL(SUM(CASE WHEN CAST(' + @col + N' AS nvarchar(max)) LIKE @oldLike THEN 1 ELSE 0 END), 0)
                   FROM ' + @full + N'
                   WHERE CAST(' + @col + N' AS nvarchar(max)) LIKE @anyAzure;';
        EXEC sp_executesql @q,
             N'@oldLike nvarchar(410), @anyAzure nvarchar(100), @any int OUTPUT, @match int OUTPUT',
             @OldLike, @AnyAzure, @any OUTPUT, @match OUTPUT;

        SET @left = @match;
        IF @Apply = 1 AND @match > 0
        BEGIN
            SET @q = N'UPDATE ' + @full + N'
                       SET ' + @col + N' = REPLACE(CAST(' + @col + N' AS nvarchar(max)), @old, @new)
                       WHERE CAST(' + @col + N' AS nvarchar(max)) LIKE @oldLike;
                       SELECT @left = COUNT(*) FROM ' + @full + N'
                       WHERE CAST(' + @col + N' AS nvarchar(max)) LIKE @oldLike;';
            EXEC sp_executesql @q,
                 N'@old nvarchar(400), @new nvarchar(400), @oldLike nvarchar(410), @left int OUTPUT',
                 @OldPrefix, @NewPrefix, @OldLike, @left OUTPUT;
        END

        UPDATE @cols SET AnyAzure = @any, ToRewrite = @match, LeftAfter = @left WHERE Id = @i;
        SET @i += 1;
    END

    -- 3. Row-level security back on, before the transaction ends
    SET @stmt = N'';
    SELECT @stmt += N'ALTER SECURITY POLICY ' + Name + N' WITH (STATE = ON);' FROM @policies;
    IF @stmt <> N'' EXEC (@stmt);

IF @Apply = 1 COMMIT; ELSE ROLLBACK;

-- ---- Report -------------------------------------------------------------
SELECT DB_NAME() AS [Database],
       CASE WHEN @Apply = 1 THEN N'APPLIED' ELSE N'DRY RUN - nothing changed' END AS Mode,
       (SELECT COUNT(*) FROM @policies) AS SecurityPoliciesHandled,
       (SELECT ISNULL(SUM(ToRewrite), 0) FROM @cols) AS RowsRewritten,
       (SELECT ISNULL(SUM(AnyAzure - ToRewrite), 0) FROM @cols) AS OtherAzureUrlsNotTouched;

SELECT SchemaName, TableName, ColumnName,
       AnyAzure  AS RowsWithAnyAzureUrl,
       ToRewrite AS RowsWithOldPrefix,
       CASE WHEN @Apply = 1 THEN LeftAfter END AS StillOldAfterUpdate
FROM @cols
WHERE AnyAzure > 0
ORDER BY ToRewrite DESC, SchemaName, TableName, ColumnName;

-- Procedures, views, functions or triggers with a hard-coded Azure URL (fix by hand)
SELECT OBJECT_SCHEMA_NAME(m.object_id) AS SchemaName, OBJECT_NAME(m.object_id) AS ObjectName, o.type_desc
FROM sys.sql_modules m JOIN sys.objects o ON o.object_id = m.object_id
WHERE m.definition LIKE N'%blob.core.windows.net%';

-- Policies must all be ON again (they were ON before the run)
SELECT name AS SecurityPolicy, is_enabled FROM sys.security_policies;
