/*
  Creates the tasks table. Safe to run more than once.
*/

IF OBJECT_ID(N'dbo.tasks', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.tasks
    (
        id          INT IDENTITY(1, 1) NOT NULL,
        title       NVARCHAR(255)      NOT NULL,
        description NVARCHAR(2000)     NOT NULL CONSTRAINT DF_tasks_description DEFAULT (N''),
        status      VARCHAR(20)        NOT NULL CONSTRAINT DF_tasks_status      DEFAULT ('pending'),
        created_at  DATETIME2          NOT NULL CONSTRAINT DF_tasks_created_at  DEFAULT (SYSUTCDATETIME()),
        updated_at  DATETIME2          NOT NULL CONSTRAINT DF_tasks_updated_at  DEFAULT (SYSUTCDATETIME()),

        CONSTRAINT PK_tasks PRIMARY KEY CLUSTERED (id),
        CONSTRAINT CK_tasks_status          CHECK (status IN ('pending', 'in_progress', 'completed')),
        CONSTRAINT CK_tasks_title_not_blank CHECK (LEN(TRIM(title)) > 0)
    );

    CREATE NONCLUSTERED INDEX IX_tasks_status ON dbo.tasks (status);
END
GO
