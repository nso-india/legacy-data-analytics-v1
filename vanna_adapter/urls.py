from django.urls import path

from .views import (
    QueryEnhancedView,
    SearchTablesView,
)

urlpatterns = [
    path("api/query-enhanced/", QueryEnhancedView.as_view(), name="query-enhanced-view"),
    path("api/search-tables/", SearchTablesView.as_view(), name="search-tables-view"),
]
