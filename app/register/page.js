<div className="grid md:grid-cols-1 gap-6">
  {/* Estate Registration */}
  <Card className="hover:border-primary transition-colors">
    <CardHeader className="text-center">
      <Building2 className="h-12 w-12 mx-auto text-primary mb-2" />
      <CardTitle>Estate Registration</CardTitle>
      <CardDescription>
        Register a new estate and become its administrator
      </CardDescription>
    </CardHeader>
    <CardContent>
      <ul className="text-sm text-muted-foreground space-y-2 mb-4">
        <li>• Create and manage your estate</li>
        <li>• Add residents and security staff</li>
        <li>• Full administrative access</li>
      </ul>
      <Link href="/register/estate">
        <Button className="w-full">
          Register Estate
        </Button>
      </Link>
    </CardContent>
  </Card>
</div>
