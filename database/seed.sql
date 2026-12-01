/*
  Sample tasks. Only inserted when the table is empty.
*/

IF NOT EXISTS (SELECT 1 FROM dbo.tasks)
BEGIN
    INSERT INTO dbo.tasks (title, description, status)
    VALUES
        (N'Set up project repository', N'Initialise Git, add .gitignore and README', 'completed'),
        (N'Design database schema',    N'Create the tasks table with constraints',   'completed'),
        (N'Build REST API',            N'Implement GET, POST and PATCH endpoints',   'in_progress'),
        (N'Write Mocha tests',         N'Cover success and failure scenarios',       'pending'),
        (N'Build React frontend',      N'List, create, update and filter tasks',     'pending');
END
GO
