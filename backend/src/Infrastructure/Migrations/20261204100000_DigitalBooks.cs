using System;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using UpscMentorship.Infrastructure.Persistence;

#nullable disable

namespace Infrastructure.Migrations
{
    /// <summary>Digital PDF books: extra book fields + free-sample leads.</summary>
    [DbContext(typeof(AppDbContext))]
    [Migration("20261204100000_DigitalBooks")]
    public partial class DigitalBooks : Migration
    {
        protected override void Up(MigrationBuilder m)
        {
            m.AddColumn<string>(name: "Kind", table: "Books", type: "nvarchar(20)", maxLength: 20, nullable: false, defaultValue: "Book");
            m.AddColumn<string>(name: "BookType", table: "Books", type: "nvarchar(100)", maxLength: 100, nullable: true);
            m.AddColumn<string>(name: "Exam", table: "Books", type: "nvarchar(20)", maxLength: 20, nullable: true);
            m.AddColumn<string>(name: "Badge", table: "Books", type: "nvarchar(100)", maxLength: 100, nullable: true);
            m.AddColumn<string>(name: "Promise", table: "Books", type: "nvarchar(500)", maxLength: 500, nullable: true);
            m.AddColumn<string>(name: "Features", table: "Books", type: "nvarchar(max)", nullable: true);
            m.AddColumn<string>(name: "Includes", table: "Books", type: "nvarchar(max)", nullable: true);
            m.AddColumn<int>(name: "Pages", table: "Books", type: "int", nullable: false, defaultValue: 0);
            m.AddColumn<int>(name: "SamplePages", table: "Books", type: "int", nullable: false, defaultValue: 0);
            m.AddColumn<string>(name: "FileFolder", table: "Books", type: "nvarchar(200)", maxLength: 200, nullable: true);
            m.AddColumn<string>(name: "BundleSlugs", table: "Books", type: "nvarchar(max)", nullable: true);
            m.AddColumn<string>(name: "SeoTitle", table: "Books", type: "nvarchar(300)", maxLength: 300, nullable: true);
            m.AddColumn<string>(name: "MetaDescription", table: "Books", type: "nvarchar(500)", maxLength: 500, nullable: true);
            m.AddColumn<int>(name: "SortOrder", table: "Books", type: "int", nullable: false, defaultValue: 0);

            m.CreateTable(
                name: "SampleLeads",
                columns: t => new
                {
                    Id = t.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    BookId = t.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    BookTitle = t.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                    Name = t.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    Email = t.Column<string>(type: "nvarchar(256)", maxLength: 256, nullable: false),
                    Phone = t.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    Consent = t.Column<bool>(type: "bit", nullable: false),
                    CreatedAt = t.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = t.Column<DateTime>(type: "datetime2", nullable: true),
                    IsDeleted = t.Column<bool>(type: "bit", nullable: false)
                },
                constraints: t => t.PrimaryKey("PK_SampleLeads", x => x.Id));
            m.CreateIndex(name: "IX_SampleLeads_CreatedAt", table: "SampleLeads", column: "CreatedAt");
        }

        protected override void Down(MigrationBuilder m)
        {
            m.DropTable(name: "SampleLeads");
            foreach (var c in new[] { "Kind", "BookType", "Exam", "Badge", "Promise", "Features", "Includes", "Pages", "SamplePages",
                                      "FileFolder", "BundleSlugs", "SeoTitle", "MetaDescription", "SortOrder" })
                m.DropColumn(name: c, table: "Books");
        }
    }
}
