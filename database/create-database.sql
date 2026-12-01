/*
  Creates the application database.
*/

IF DB_ID(N'Task Management') IS NULL
BEGIN
    CREATE DATABASE [Task Management];
END
GO
