from django.urls import path
from rest_framework_simplejwt.views import (
    TokenRefreshView,
    TokenVerifyView,
)
from user_management.jwt_auth import SecureTokenObtainPairView
from .views import (
    FileUploadView,
    ProfileView,
    RawFileView,
    ProcessedFileView,
    DocLingJSONView,
    FileReview,
    AICommentsView,
    ExtractedTableMappingView,
    FileDeleteView,
    ChangeLogView,
    SQLDumpView,
    TotalTablesIndexedView,
    ListAllTablesView,
)

urlpatterns = [
    path("api/upload/", FileUploadView.as_view(), name="file-upload"),
    path("api/token/", SecureTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("api/token/verify/", TokenVerifyView.as_view(), name="token_verify"),
    path("api/profile/", ProfileView.as_view(), name="user-profile"),
    path("api/files/<int:id>/raw/", RawFileView.as_view(), name="raw-file-view"),
    path(
        "api/files/<int:id>/processed/",
        ProcessedFileView.as_view(),
        name="processed-file-view",
    ),
    path(
        "api/files/<int:file_id>/docling-json/",
        DocLingJSONView.as_view(),
        name="file-docling-json",
    ),
    path(
        "api/files/<int:file_id>/approve-file/",
        FileReview.as_view(),
        name="file-approve",
    ),
    path(
        "api/files/<int:file_id>/ai-comments/",
        AICommentsView.as_view(),
        name="ai-comments",
    ),
    path(
        "api/files/<int:file_id>/delete/", FileDeleteView.as_view(), name="file-delete"
    ),
    path(
        "api/table-mappings/",
        ExtractedTableMappingView.as_view({"get": "list"}),
        name="table-mappings-list",
    ),
    path(
        "api/change-logs/",
        ChangeLogView.as_view({"get": "list", "post": "create"}),
        name="change-logs",
    ),
    path(
        "api/change-logs/<int:pk>/",
        ChangeLogView.as_view(
            {
                "get": "retrieve",
                "put": "update",
                "patch": "partial_update",
                "delete": "destroy",
            }
        ),
        name="change-log-detail",
    ),
    path("api/sql-dump/", SQLDumpView.as_view(), name="sql-dump"),
    path("api/total-tables-indexed/", TotalTablesIndexedView.as_view(), name="total-tables-indexed"),
    path("api/list-all-tables/", ListAllTablesView.as_view(), name="list-all-tables"),
]
